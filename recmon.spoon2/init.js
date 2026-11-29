const largeClipboardLength = 2048
const actions = [
	["cpuUsage", "1", cpuUsage, "Speak CPU usage"],
	["ramUsage", "2", ramUsage, "Speak RAM usage"],
	["diskUsage", "3", diskUsage, "Speak disk usage"],
	["osVersion", "4", osVersion, "Speak OS version"],
	["uptime", "5", uptime, "Speak uptime"],
	["battery", "6", battery, "Speak battery status"],
	["audioDevices", "7", audioDevices, "Speak audio devices"],
	["pasteboard", "8", pasteboard, "Speak clipboard"]
]

module.exports = {
	bindings: Object.fromEntries(actions.map(([name, , pressed, message]) => [name, { pressed, message }])),
	defaultHotkeys: Object.fromEntries(actions.map(([name, key]) => [name, [["ctrl", "shift"], key]]))
}

function speak(text) {
	if (hs.application.matchingName("VoiceOver")) {
		const escaped = text.replace(/\\/g, "\\\\").replace(/"/g, "\\\"")
		hs.osascript.applescript(`tell application "VoiceOver" to output "${escaped}"`)
		return
	}
	hs.task.runAsync("/usr/bin/say", [text])
}

function round(num, places = 2) {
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

// v2 has no live CPU usage API, so take a fresh one-second sample from top, like hs.host.cpuUsage() did.
async function cpuUsage() {
	const { stdout } = await hs.task.runAsync("/usr/bin/top", ["-l", "2", "-n", "0", "-s", "1"])
	const lines = stdout.split("\n").filter(line => line.startsWith("CPU usage:"))
	const [user, system, idle] = lines.at(-1).match(/[\d.]+/g).map(Number)
	speak(`Average CPU load ${round(100 - idle)}%. User: ${round(user)}%. System: ${round(system)}%`)
}

// Activity Monitor's figure uses private APIs, so count used memory as everything the system can't instantly reclaim. This tracks it to within about 1GB.
async function ramUsage() {
	const [vmStat, sysctl] = await Promise.all([
		hs.task.runAsync("/usr/bin/vm_stat", []),
		hs.task.runAsync("/usr/sbin/sysctl", ["-n", "hw.memsize", "vm.swapusage"])
	])
	const pageSize = Number(vmStat.stdout.match(/page size of (\d+) bytes/)[1])
	const pages = name => Number(vmStat.stdout.match(new RegExp(`${name}:\\s+(\\d+)`))[1])
	const [memSize, swapUsage] = sysctl.stdout.split("\n")
	const total = Number(memSize)
	const reclaimable = (pages("Pages free") + pages("Pages inactive") + pages("Pages speculative") + pages("Pages purgeable")) * pageSize
	const used = total - reclaimable
	let res = `Physical: ${bytesToHuman(used)} of ${bytesToHuman(total)} used (${percent(used, total)}%). `
	const megabytes = name => Number(swapUsage.match(new RegExp(`${name} = ([\\d.]+)M`))?.[1] ?? 0) * 1024 * 1024
	const swapUsed = megabytes("used")
	res += swapUsed > 0 ? `Swap: ${bytesToHuman(swapUsed)} of ${bytesToHuman(megabytes("total"))} used.` : "Swap: 0 bytes used."
	speak(res)
}

function diskUsage() {
	const descriptions = Object.values(hs.fs.volumes()).map(volume => {
		const used = volume.totalCapacity - volume.availableCapacity
		return `${volume.name}: ${bytesToHuman(used)} of ${bytesToHuman(volume.totalCapacity)} used (${percent(used, volume.totalCapacity)}%). `
	})
	speak(descriptions.join(""))
}

function osVersion() {
	speak(hs.appinfo.osVersion)
}

async function uptime() {
	const { stdout } = await hs.task.runAsync("/bin/sh", [`${__dirname}/uptime.sh`])
	speak(stdout.trim())
}

function battery() {
	const info = hs.power.batteryInfo()
	if (info?.source === "ac" && !info.isCharging) {
		speak(`${Math.floor(info.percentage)}%, Plugged in, not charging.`)
	} else if (info?.source === "ac") {
		const remaining = info.timeToFullCharge ? `${minutesToHours(info.timeToFullCharge)} until full.` : "Calculating time until full."
		speak(`${Math.floor(info.percentage)}%, Charging. ${remaining}`)
	} else if (info?.source === "battery") {
		const remaining = info.timeRemaining ? `${minutesToHours(info.timeRemaining)} until empty.` : "Calculating time until empty."
		speak(`${Math.floor(info.percentage)}%, Not charging. ${remaining}`)
	} else {
		speak("Unable to obtain battery information.")
	}
}

function audioDevices() {
	const input = hs.audiodevice.defaultInputDevice()
	const output = hs.audiodevice.defaultOutputDevice()
	let res = `Input: ${input.name}`
	if (input.volume !== null) res += ` (volume ${Math.floor(input.volume * 100)}%)`
	if (input.inputMuted) res += " Muted"
	res += `. Output: ${output.name} (${Math.floor(output.volume * 100)}%).`
	speak(res)
}

function pasteboard() {
	const contents = hs.pasteboard.readString()
	if (!contents) speak("The clipboard is empty.")
	else if (contents.length >= largeClipboardLength) speak(`The clipboard contains a large portion of text. It is ${contents.length} characters long.`)
	else speak(`Clipboard contains: ${contents}`)
}
