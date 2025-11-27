# Changelog

All notable changes to the *Commodiesel Language Support* extension will be documented here.

---

## [1.0.0] – Initial Release
### Added
- Full syntax highlighting for the Commodiesel `.cdsl` language.
- Complete autocompletion system for:
  - Global functions (`stop`, `beep`, etc.)
  - Core APIs (`os`, `gpio`, `control`, `render`, `texture`, `sprite`, `sound`)
  - Object methods (`Clone`, `Destroy`, `SetPixels`, …)
  - Render properties.
- Context-aware autocompletion:
  - Globals only appear on empty lines or after `local`.
  - Object methods only appear after `:` or `.`
  - Snippets avoid duplicate `local` statements (e.g., `local tex = texture.new()`).
  - Proper autocompletion for object instance methods (`mySprite:Destroy()`, etc.)
- Snippets for all supported API functions.
- Intelligent code templates for:
  - `if … then / end`
  - `while … do / end`
  - `repeat / until`
  - `function() … end`
  - Callback templates for `control:Connect()` and `gpio:Connect()`.
- Quality-of-life editor features:
  - Auto-closing brackets, quotes, and parentheses.
  - Auto-indentation rules for Lua-style blocks.
  - Comment support (`//` and `/* */`).

---

This file will be updated with each release.
