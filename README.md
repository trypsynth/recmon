# Recmon

Recmon is a [Hammerspoon 2](https://www.hammerspoon.org/2/) spoon that allows you to obtain information about your CPU load, drive usage, etc at the press of a button.

## Installation

First, download and install Hammerspoon 2. You can do so either [from their Github](https://github.com/Hammerspoon/Hammerspoon2/releases/latest), or through homebrew simply by running:

```bash
$ brew install --cask hammerspoon/tap/hammerspoon2
```

in the terminal. Once you have it installed, run it, and follow the prompts to grant accessibility permissions (I also choose to show it in the menu bar only in its settings, so it stays out of your command-tab switcher)

You also need to allow external apps to control VoiceOver through Apple Script. To do so, open VoiceOver utility with VO + f8, navigate to the "General" section and check the "Allow VoiceOver to be controlled with AppleScript" checkbox.

Once Hammerspoon 2 is installed and configured, add the following line to your `init.js`:

```js
hs.spoons.use("recmon", { source: "trypsynth/recmon", hotkeys: "default" })
```

Reload your configuration for your new changes to take effect. Mac OS will warn you that Hammerspoon 2 is trying to control Voice Over. Grant it permission and the spoon should start working. If VoiceOver isn't running, recmon speaks with the system voice instead.

## Features

To use each feature, simply press ctrl+shift+the number next to it.

1. Speak average CPU load, and how its distributed.
2. Speak RAM usage. macOS doesn't expose the exact figure Activity Monitor shows, so this counts used memory as everything the system can't instantly reclaim, which tracks Activity Monitor to within about 1GB. It also speaks swap usage.
3. Speak storage information about all connected drives. Mounted disk images, like DMGs, are skipped.
4. Speak the macOS version: its name, version number and build, e.g. "macOS Golden Gate, 27.0.1, build 26A434". The name comes from a table in the spoon, as macOS doesn't store it anywhere readable; add new releases there.
5. Speak system uptime.
6. Speak battery percentage, state, and time remaining, followed by the battery of any connected Bluetooth devices that report one, like AirPods.
7. Speak your default output device, its volume, and whether it's muted.
8. Speak your default input device, its volume, and whether it's muted.
9. Speak the text that's currently on your clipboard/pasteboard (if any).
0. Speak the five processes using the most CPU, with their percentages. This takes about a second, as it samples CPU use fresh, like Activity Monitor does. Percentages can go over 100%, since a process can use more than one core. An app with several processes can appear more than once: Safari, for example, runs separate "Safari Web Content" processes for different web pages, so two busy pages show as two entries.

## Configuration

| Setting | Type | Default | What it does |
| --- | --- | --- | --- |
| `decimalPlaces` | number | `2` | How many decimal places percentages and sizes are rounded to. |

Set it with the `config` option:

```js
hs.spoons.use("recmon", { source: "trypsynth/recmon", hotkeys: "default", config: { decimalPlaces: 0 } })
```

## Contributing

If there's a feature you'd like to see added, feel free to open a pull request/issue. I'd prefer issues get opened before forging ahead with huge pull requests, unless the feature is already on the todo list.

## Credits

Instillation instructions adapted from [Indent Beeper](https://github.com/pitermach/IndentBeeper), and [Speech History](http://github.com/mikolysz/speech-history).
