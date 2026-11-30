const largeClipboardLength = 2048
const topProcessCount = 5
const cpuSampleSeconds = 0.25
const earbudParts = ["left", "right", "case"]
const secondsPerMinute = 60
const minutesPerHour = 60
const hoursPerDay = 24
const listFormat = new Intl.ListFormat("en-US", { type: "conjunction" })
const macOSNames = { 11: "Big Sur", 12: "Monterey", 13: "Ventura", 14: "Sonoma", 15: "Sequoia", 26: "Tahoe", 27: "Golden Gate" }
const friendlyProcessNames = {
	"com.apple.WebKit.WebContent": "Web page content",
	"com.apple.WebKit.GPU": "Web graphics",
	"com.apple.WebKit.Networking": "Web networking"
}
const actions = [
	["cpuUsage", "1", cpuUsage, "Speak CPU usage"],
	["ramUsage", "2", ramUsage, "Speak RAM usage"],
	["diskUsage", "3", diskUsage, "Speak disk usage"],
	["osVersion", "4", osVersion, "Speak macOS version"],
	["uptime", "5", uptime, "Speak uptime"],
	["battery", "6", battery, "Speak battery status"],
	["outputDevice", "7", outputDevice, "Speak output device"],
	["inputDevice", "8", inputDevice, "Speak input device"],
	["pasteboard", "9", pasteboard, "Speak clipboard"],
	["topProcesses", "0", topProcesses, "Speak top processes"]
]
let topProcessesRunning = false

const recmon = module.exports = {
	decimalPlaces: 2,
	bindings: Object.fromEntries(actions.map(([name, , pressed, message]) => [name, { pressed, message }])),
	defaultHotkeys: Object.fromEntries(actions.map(([name, key]) => [name, [["ctrl", "shift"], key]]))
}

// hs.speech.announce() is silent for background apps like Hammerspoon, so VoiceOver users hear text through VoiceOver's AppleScript instead.
function speak(text) {
	if (hs.speech.isVoiceOverRunning) {
		const escaped = text.replace(/\\/g, "\\\\").replace(/"/g, "\\\"")
		hs.osascript.applescript(`tell application "VoiceOver" to output "${escaped}"`)
		return
	}
	hs.speech.speak(text)
}

function round(num, places = recmon.decimalPlaces) {
	const mult = 10 ** places
	return Math.round(num * mult) / mult
}

function bytesToHuman(size) {
	const units = ["B", "KB", "MB", "GB", "TB"]
	let unit = 0
	while (size >= 1024 && unit < units.length - 1) {
		size /= 1024
		unit++
	}
	return `${round(size)}${units[unit]}`
}

function percent(part, total) {
	return round(part / total * 100)
}

function minutesToHours(totalMinutes) {
	const hours = Math.floor(totalMinutes / 60)
	const minutes = Math.floor(totalMinutes % 60)
	return hours > 0 ? `${hours} hours, ${minutes} minutes` : `${minutes} minutes`
}

async function cpuUsage() {
	const { active, user, system } = await hs.hostinfo.cpuUsage(cpuSampleSeconds)
	speak(`Average CPU load ${round(active)}%. User: ${round(user)}%. System: ${round(system)}%`)
}

// Activity Monitor's "Memory Used" is app memory plus wired plus compressed.
function ramUsage() {
	const memory = hs.hostinfo.memoryUsage()
	const swap = hs.hostinfo.swapUsage()
	const used = memory.appMemory + memory.wired + memory.compressed
	let res = `Physical: ${bytesToHuman(used)} of ${bytesToHuman(memory.total)} used (${percent(used, memory.total)}%). `
	res += swap.used > 0 ? `Swap: ${bytesToHuman(swap.used)} of ${bytesToHuman(swap.total)} used.` : "Swap: 0 bytes used."
	speak(res)
}

async function diskImageMountPoints() {
	const { stdout } = await hs.task.runAsync("/usr/bin/hdiutil", ["info", "-plist"])
	const images = hs.plist.fromString(stdout)?.images ?? []
	return new Set(images.flatMap(image => image["system-entities"].map(entity => entity["mount-point"]).filter(Boolean)))
}

async function diskUsage() {
	const diskImages = await diskImageMountPoints()
	const drives = Object.entries(hs.fs.volumes()).filter(([mountPoint]) => !diskImages.has(mountPoint)).map(([, volume]) => volume)
	const descriptions = drives.map(volume => {
		const used = volume.totalCapacity - volume.availableCapacity
		return `${volume.name}: ${bytesToHuman(used)} of ${bytesToHuman(volume.totalCapacity)} used (${percent(used, volume.totalCapacity)}%). `
	})
	speak(descriptions.join(""))
}

// macOS 27 doesn't store its marketing name anywhere readable, so it comes from macOSNames. Add new releases there.
function osVersion() {
	const info = hs.plist.fromFile("/System/Library/CoreServices/SystemVersion.plist") ?? {}
	const version = info.ProductVersion ?? ""
	const name = macOSNames[parseInt(version)]
	let res = `macOS${name ? ` ${name}` : ""}, ${version}${info.ProductVersionExtra ? ` ${info.ProductVersionExtra}` : ""}`
	if (info.ProductBuildVersion) res += `, build ${info.ProductBuildVersion}`
	speak(`${res}.`)
}

function plural(count, unit) {
	return `${count} ${unit}${count === 1 ? "" : "s"}`
}

async function uptime() {
	const { stdout } = await hs.task.runAsync("/usr/sbin/sysctl", ["-n", "kern.boottime"])
	const bootSeconds = Number(stdout.match(/sec = (\d+)/)[1])
	const totalMinutes = Math.floor((Date.now() / 1000 - bootSeconds) / secondsPerMinute)
	const days = Math.floor(totalMinutes / (minutesPerHour * hoursPerDay))
	const hours = Math.floor(totalMinutes / minutesPerHour) % hoursPerDay
	const minutes = totalMinutes % minutesPerHour
	const parts = [[days, "day"], [hours, "hour"], [minutes, "minute"]].filter(([count]) => count > 0).map(([count, unit]) => plural(count, unit))
	speak(`Up for ${parts.length ? listFormat.format(parts) : "less than a minute"}.`)
}

function macBatteryReport() {
	const info = hs.power.batteryInfo()
	if (info?.source === "ac" && !info.isCharging) return `${Math.floor(info.percentage)}%, Plugged in, not charging.`
	if (info?.source === "ac") {
		const remaining = info.timeToFullCharge ? `${minutesToHours(info.timeToFullCharge)} until full.` : "Calculating time until full."
		return `${Math.floor(info.percentage)}%, Charging. ${remaining}`
	}
	if (info?.source === "battery") {
		const remaining = info.timeRemaining ? `${minutesToHours(info.timeRemaining)} until empty.` : "Calculating time until empty."
		return `${Math.floor(info.percentage)}%, Not charging. ${remaining}`
	}
	return "Unable to obtain battery information."
}

function bluetoothBatteryReport(device) {
	const levels = device.batteryLevels
	const parts = levels ? earbudParts.filter(part => levels[part] !== undefined).map(part => `${part} ${levels[part]}%`) : [`${device.batteryLevel}%`]
	return `${device.name ?? "Unknown device"}: ${parts.join(", ")}.`
}

function battery() {
	const devices = hs.bluetooth.connectedDevices().filter(device => device.batteryLevel !== null || device.batteryLevels)
	speak([macBatteryReport(), ...devices.map(bluetoothBatteryReport)].join(" "))
}

function deviceReport(label, device, volume, muted) {
	if (!device) return `No ${label.toLowerCase()} device.`
	let res = `${label}: ${device.name}`
	if (volume !== null && volume !== undefined) res += `, volume ${Math.round(volume * 100)}%`
	if (muted) res += ", muted"
	return `${res}.`
}

function outputDevice() {
	const device = hs.audiodevice.defaultOutputDevice()
	speak(deviceReport("Output", device, device?.volume, device?.muted))
}

function inputDevice() {
	const device = hs.audiodevice.defaultInputDevice()
	speak(deviceReport("Input", device, device?.inputVolume, device?.inputMuted))
}

async function processName(pid) {
	const appName = hs.application.fromPID(pid)?.name
	if (appName) return appName
	try {
		const { stdout } = await hs.task.runAsync("/bin/ps", ["-o", "comm=", "-p", String(pid)])
		const command = stdout.trim().split("/").at(-1)
		return friendlyProcessNames[command] ?? command
	} catch {
		return null
	}
}

// top takes a fresh one-second sample like Activity Monitor does, where ps alone reports a smoothed average over the last minute or so. Its first sample has no CPU figures yet, so use the second.
async function topProcesses() {
	if (topProcessesRunning) return
	topProcessesRunning = true
	try {
		const { stdout } = await hs.task.runAsync("/usr/bin/top", ["-l", "2", "-s", "1", "-o", "cpu", "-n", String(topProcessCount * 2), "-stats", "pid,cpu,command"])
		const secondSample = stdout.split(/^PID.*$/m)[2] ?? ""
		const rows = secondSample.trim().split("\n").map(line => line.trim().split(/\s+/)).filter(([pid, , command]) => pid && command !== "top")
		const named = await Promise.all(rows.map(async ([pid, cpu]) => {
			const name = await processName(Number(pid))
			return name && `${name} ${Math.round(Number(cpu))}%`
		}))
		const parts = named.filter(Boolean).slice(0, topProcessCount)
		speak(parts.length ? `Top processes: ${parts.join(", ")}.` : "No processes found.")
	} catch (e) {
		console.error(`[recmon] Couldn't read processes: ${e.message}`)
		speak("Couldn't read processes.")
	} finally {
		topProcessesRunning = false
	}
}

function pasteboard() {
	const contents = hs.pasteboard.readString()
	if (!contents) speak("The clipboard is empty.")
	else if (contents.length >= largeClipboardLength) speak(`The clipboard contains a large portion of text. It is ${contents.length} characters long.`)
	else speak(`Clipboard contains: ${contents}`)
}
