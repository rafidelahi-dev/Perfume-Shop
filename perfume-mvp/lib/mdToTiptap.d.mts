export function inline(s: string): unknown[]
export function mdToTiptap(md: string): { type: 'doc'; content: any[] }
export function splitDraft(file: string): { meta: Record<string, any>; body: string }
