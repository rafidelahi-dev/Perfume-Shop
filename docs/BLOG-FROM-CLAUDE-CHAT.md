# Write blog posts from Claude chat (no Claude Code session)

Claude Desktop starts a tiny local program (`perfume-mvp/scripts/blog-mcp/server.mjs`, about 60 MB while a chat uses it, nothing when idle). It gives the chat the same abilities Claude Code had for blogs: the playbook of rules, catalogue lookup, nightly shop prices, live shop search, link checks, cover and notes-diagram images, rule checking, saving a draft and publishing.

## One-time setup (already done on this PC)
1. Config file: `%APPDATA%\Claude\claude_desktop_config.json` (Microsoft Store install: `C:\Users\Asus\AppData\Local\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Roaming\Claude\claude_desktop_config.json`):
   ```json
   {
     "mcpServers": {
       "cloudperfume-blog": {
         "command": "C:\\Program Files\\nodejs\\node.exe",
         "args": ["E:\\Projects\\Perfume-Shop\\perfume-mvp\\scripts\\blog-mcp\\server.mjs"]
       }
     }
   }
   ```
   Same place in the app: Settings > Developer > Edit Config.
2. Quit Claude Desktop fully (tray icon > Quit) and open it again. Settings > Developer shows `cloudperfume-blog` as running.
3. Make a Project called "Cloud PerfumeBD blog" and paste this as its instructions:
   > You write blog posts for Cloud PerfumeBD. Before anything else call `blog_playbook` and follow it exactly. Use only the cloudperfume-blog tools for catalogue, prices, images, saving and publishing. Save as a draft first; publish only when I say so.

The server reads `perfume-mvp/.env.local` itself, so no keys go into Claude's config. Do not move or delete that file.

## Every post
Open the project, then type for example: "Write a blog about Rave Now vs Qaed Al Fursan, notes breakdown, diagram, which suits what, the whole nine yards". (Or pick the **write_blog** prompt from the + menu.) Claude will:
1. read the playbook, check existing posts, and look up each perfume in the catalogue (adding missing ones);
2. pull prices (nightly feed, then live shop search for gaps) and check every link;
3. write the post and build the cover and notes diagram;
4. run the rule check (`lint_draft`), fix what it finds, and save a draft;
5. tell you what it could not verify. Say "publish" and it publishes, refreshes the live pages and gives you the link.

Posts always show **Cloud PerfumeBD** as the author.

## What is checked before saving
Front matter and SEO fields, FAQ of 3 or more, key takeaways, the fake-check link, every `/fragrance` link exists and is tagged both ways, internal links exist, images exist, no links inside bold, no source names (Fragrantica etc.), no ScentBD or excluded shops, no leftover markers. Errors block the save.

## Limits
- It only works on this PC while the project folder exists (it is a local program). Claude on the phone or claude.ai in a browser cannot see it.
- Prices come from 11 shops. Others (perfumeshop.com.bd, Arabian Shelf, Rokomari) need Claude's own web search; the playbook says so.
- New catalogue rows get no picture: add one in Superadmin > Perfumes.
- Edits to the rules: change `scripts/blog-mcp/playbook.md` (what Claude is told) or `scripts/blog-mcp/lint.mjs` (what is enforced). Restart Claude Desktop after changes.
