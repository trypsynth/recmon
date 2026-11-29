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
2. Speak RAM usage (not working yet, see todo).
3. Speak storage information about all connected drives.
4. Speak OS version.
5. Speak system uptime.
6. Speak battery percentage, state, and time remaining.
7. Speak information about your default input/output devices, their volume, and in the case of your input device, if its muted or not.
8. Speak the text that's currently on your clipboard/pasteboard (if any).

## Todo

* Add RAM usage. I couldn't find a reliable way to obtain RAM usage like Activity Monitor does, because the Mac had to be a special snowflake and introduce app memory and document no way to obtain it other than activity monitor. The outline for RAM usage is there, and the hotkey is bound, it just doesn't do anything yet.

## Contributing

If there's a feature you'd like to see added, feel free to open a pull request/issue. I'd prefer issues get opened before forging ahead with huge pull requests, unless the feature is already on the todo list.

## Credits

Instillation instructions adapted from [Indent Beeper](https://github.com/pitermach/IndentBeeper), and [Speech History](http://github.com/mikolysz/speech-history).
