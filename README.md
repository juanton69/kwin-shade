# KWin Shade

Roll a KDE Plasma window up to its titlebar by scrolling on the titlebar.

Plasma 6.8 no longer shades Wayland windows, and the titlebar wheel actions
no longer include shade. KWin Shade resizes the window to the titlebar
instead. Scroll up rolls it up. Scroll down restores the size it had before.

The script listens to the built-in titlebar action **Change opacity**, puts
the opacity straight back, and uses the direction of that step as the wheel
direction. While the pointer is on the titlebar of a fully opaque window, the
opacity is nudged to 0.999 so an upward scroll can still register. That step
is smaller than one visible opacity level, and the previous opacity returns
when the pointer leaves.

## Requirements

- KDE Plasma 6.8 or newer, with KWin on Wayland
- A window decoration that leaves the titlebar wheel event to KWin (Breeze and
  Aurorae do)

## Install

From the project directory:

```bash
chmod +x install.sh uninstall.sh
./install.sh
```

That copies the script to:

`~/.local/share/kwin/scripts/kwinshade`

It also sets two keys in `~/.config/kwinrc`:

- `Plugins` / `kwinshadeEnabled=true`
- `MouseBindings` / `CommandTitlebarWheel=Change opacity`

Leave the titlebar mouse-wheel action on **Change opacity**. Another choice
turns the gesture off. The setting is under **System Settings → Window
Management → Window Behavior → Titlebar Actions**.

## Use

- Scroll up on a titlebar to collapse the window to that titlebar.
- Scroll down on the titlebar to restore it.
- Move a rolled-up window by dragging the titlebar. Scroll down to open it
  again at the new position.

Fullscreen windows, panels, menus, and windows that cannot be resized are
left alone. A maximized window is unmaximized before it is rolled up. Some
applications refuse a titlebar-sized height and pop back open.

## Uninstall

```bash
./uninstall.sh
```

If the titlebar wheel action is still **Change opacity**, uninstall sets it
back to **Nothing**.
