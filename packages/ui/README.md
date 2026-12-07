# @sheetforge/ui — spreadsheet-native design system

SheetForge turns spreadsheets into data, so its UI speaks the language of a spreadsheet.

## Principles

1. **Paper and ink.** Warm off-white surfaces (`background`), near-black text (`foreground`), white cells (`card`).
2. **One accent: cobalt.** `primary` means action, focus and selection, like the selected-cell border in a sheet. One filled primary button per view.
3. **Grid, not boxes.** Group with hairline `border-grid` lines and adjacent cells that share borders, not with floating cards and shadows.
4. **Cells are square.** Small radii (`rounded-sm`…`rounded-lg`); no pill cards, no `rounded-2xl`.
5. **Numbers are mono.** Counts, IDs, cell references and code use `font-mono tabular-nums`, right-aligned in tables.
6. **Status is conditional formatting.** `success` / `warning` / `destructive`, always as a dot **plus a label** (`StatusDot`), never colour alone.
7. **Plain words.** Copy follows the ux-design-playbook: say what it does, no jargon.

## Tokens (`src/styles/sheetforge.css`)

| Token | Use |
| --- | --- |
| `background` / `foreground` | paper / ink |
| `card` | cells and panels |
| `primary` | cobalt: the main action, focus ring, selection edge |
| `selection` | selected / hovered row fill |
| `grid` | hairline cell lines (`border-grid`) |
| `header` / `header-foreground` | row-number and column-letter strips, sheet-tab bar |
| `muted` / `muted-foreground` | secondary fills and text |
| `success` / `warning` / `destructive` | status |
| `chart-1…4` | categorical data |

Fonts: **Geist** for UI, **JetBrains Mono** for numbers, IDs and code.
Utility: `sheet-grid` draws a faint spreadsheet grid (empty states, hero panels).
Light and dark themes are both defined; components use tokens only.

## Components

| Component | What it is |
| --- | --- |
| `FormulaBar` | Page header: `[A1] fx Title` + description + actions. Renders the page's single `h1`. |
| `GridTable` | Table with lettered columns, numbered rows, grid lines, cobalt row edge on hover/focus. |
| `CellRef` / `columnLetter()` | Mono cell-reference chip (`A1`, `B12`). |
| `StatusDot` | Status as coloured dot + text label. |
| `AlertMatrix` | Inline success / error / pending / info message. |
| button, card, badge, input, tabs, dialog, dropdown-menu, … | shadcn components on Base UI, themed by the tokens. |

## Use it

```css
/* app stylesheet */
@import "@sheetforge/ui/styles.css";
@source "../../../packages/ui/src";
```

```tsx
import { FormulaBar } from '@sheetforge/ui/components/formula-bar'
import { Button } from '@sheetforge/ui/components/button'
```
