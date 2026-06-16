# Content Plan

Read `{{paths.article}}` (if present) and produce both files in one pass:

1. `{{paths.script}}` — platform narration script per `references/SCRIPT-STYLE.md`
2. `{{paths.outline}}` — chapter/step plan per `references/OUTLINE-FORMAT.md`

Constraints:
- Keep the source language (locale: {{config.locale}})
- Total chapters ≤ {{limits.maxChapters}}, total steps ≤ {{limits.maxTotalSteps}}
- Do not delete `{{paths.article}}` when it exists (dual-source principle)
- Run self-check against SCRIPT-STYLE and OUTLINE-FORMAT before finishing

Write files to the workspace paths above. Do not start presentation code.
