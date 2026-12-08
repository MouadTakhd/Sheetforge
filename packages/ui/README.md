# @sheetforge/ui

SheetForge's design system: a calm, light converter app with one brand colour (green) and a full dark mode. It is shadcn components on Base UI, Tailwind CSS v4 and OKLCH tokens.

## Use it

```css
/* apps/web/src/index.css */
@import '@sheetforge/ui/styles.css';
@source "../../../packages/ui/src";
```

```tsx
import { Button } from '@sheetforge/ui/components/button'
import { PageHeader } from '@sheetforge/ui/components/page-header'
```

## Rules

- **One green.** `primary` (`oklch(0.52 0.15 150)`, brighter in dark mode) is used for the main action on a screen, focus rings, the active step and selection. Every other surface is neutral.
- **Status always comes with a label.** Use `StatusDot` with the `success`, `warning`, `destructive` or `neutral` tone, plus text.
- **Tokens only.** Use `bg-card`, `text-muted-foreground`, `border` and the like. Don't use palette colours or hex values. If a component uses tokens only, dark mode works without extra code.
- **Shapes.** Cards are `rounded-xl border bg-card` and dialogs are `rounded-2xl`. The main CTA is `size="lg"` with `h-11 rounded-xl`.
- **Type.** Use Geist for text and Geist Mono for IDs and code. Page titles are `text-3xl font-extrabold tracking-tight`. Numbers get `tabular-nums`.
- **Texture.** `dot-grid` gives a subtle dot background. Use it for empty states and showcase panels, never behind body text.
- **Links as buttons.** A `Button` that renders a router `Link` needs `nativeButton={false}`.

## SheetForge components

| Component | Purpose |
| --- | --- |
| `Logo` | The green tile mark |
| `PageHeader` | The single `h1`, a description and actions on the right |
| `Stepper` | Upload → Choose format → Download progress |
| `DataTable` | A typed table where the first cell becomes a button when rows are clickable |
| `StatusDot` | A status dot with a text label |
| `AlertMatrix` | Token-based alerts with `role="alert"` or `role="status"` |

Everything else is stock shadcn, restyled through tokens only.
