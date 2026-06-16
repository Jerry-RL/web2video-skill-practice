# Chapter Implementation

Mode: **{{chapter.mode}}** (anchor | single)

Implement chapter **{{chapter.ordinal}}. {{chapter.id}}** — {{chapter.title}}

## Paths (hard rules)

- Write only under: `presentation/src/chapters/{{chapter.folderName}}/`
- Component file **must** be named: `{{chapter.componentName}}.tsx`
- CSS prefix for this chapter: `{{chapter.cssPrefix}}`
- Create: `{{chapter.componentName}}.tsx`, `{{chapter.componentName}}.css`, `narrations.ts`

## Forbidden

- Do NOT edit `presentation/src/registry/chapters.ts`
- Do NOT edit `presentation/src/App.tsx`
- Do NOT modify other chapter folders

## Read first

- `references/CHAPTER-CRAFT.md` (single entry — principles, anti-patterns, completion checklist)
- `content/outline.md` — this chapter's section + info pool
- `content/script.md` — narration beats for this chapter
- `source/article.md` — visual detail source (if exists)
- `content/theme.json` + `themes/{{config.themeId}}/theme.json` — mood/tokens

{{#if chapter.mode == "anchor"}}
## Anchor chapter

- Remove `presentation/src/chapters/01-example` if scaffold left it
- This chapter is the visual anchor for the project — full quality, real assets where possible
{{else}}
## Follow-on chapter

- Use chapter 1 code as **style reference** (not visual copy-paste)
- Independent CSS prefix; animation/rhythm free per CHAPTER-CRAFT
{{/if}}

## narrations.ts

- `narrations.length` === number of steps in TSX (`step === 0` .. `step === N-1`)
- One beat = one step = one full-screen idea
