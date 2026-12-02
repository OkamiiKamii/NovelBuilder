// Status Panels in the chapter (src/domain/systems/statusPanel.ts): a run of paragraphs that begins with
// 【Status Panel】 and goes on while each paragraph is one 【…】 line. They stay ordinary paragraphs (the manuscript
// format is unchanged); here they are only drawn as one box, with an Edit button that asks the app to open the
// character's panel. The app answers with new lines, which replace the run in one step (one Undo takes it back).

import type { Editor } from '@tiptap/core';
import { Fragment, type Node as PMNode, type Schema } from '@tiptap/pm/model';
import { type EditorState, Plugin, PluginKey, TextSelection, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

import { isPanelLine, nameLabel, panelHeader } from '../src/domain/systems/statusPanelText';

/** A panel in the document: where its paragraphs start and end, its lines, and the character its name links to. */
export type PanelRun = { from: number; to: number; lines: string[]; entryId: string | null };

/** Every panel, top to bottom. */
export function panelRuns(doc: PMNode): PanelRun[] {
  const runs: PanelRun[] = [];
  let open: PanelRun | null = null;
  doc.forEach((node, pos) => {
    const text = node.type.name === 'paragraph' ? node.textContent : null;
    if (text !== null && text.trim() === panelHeader) {
      if (open) runs.push(open);
      open = { from: pos, to: pos + node.nodeSize, lines: [text.trim()], entryId: null };
      return;
    }
    if (open && text !== null && isPanelLine(text)) {
      open.to = pos + node.nodeSize;
      open.lines.push(text.trim());
      node.descendants((child) => {
        const link = child.marks.find((m) => m.type.name === 'entityLink');
        if (open && open.entryId === null && link && typeof link.attrs['entryId'] === 'string') open.entryId = link.attrs['entryId'];
      });
      return;
    }
    if (open) runs.push(open);
    open = null;
  });
  if (open) runs.push(open);
  return runs;
}

/** The lines as paragraphs, the name on the Name line linked to the character. */
function paragraphsOf(schema: Schema, lines: readonly string[], entryId: string | null): PMNode[] {
  const link = entryId ? schema.marks['entityLink']?.create({ entryId }) : undefined;
  const prefix = `【${nameLabel}: `;
  return lines.map((line) => {
    if (link && line.startsWith(prefix) && line.endsWith('】') && line.length > prefix.length + 1) {
      const name = line.slice(prefix.length, -1);
      return schema.nodes.paragraph.create(null, [schema.text(prefix), schema.text(name, [link]), schema.text('】')]);
    }
    return schema.nodes.paragraph.create(null, line.length > 0 ? schema.text(line) : null);
  });
}

/** Puts a new panel in at the caret: in place of the caret's paragraph when it is empty, else after it. */
export function insertPanel(editor: Editor, lines: readonly string[], entryId: string | null): void {
  const { state } = editor;
  const $from = state.selection.$from;
  const top = $from.depth >= 1 ? $from.before(1) : 0;
  const block = state.doc.nodeAt(top);
  const nodes = paragraphsOf(state.schema, lines, entryId);
  let tr = state.tr;
  let end: number;
  if (block && block.type.name === 'paragraph' && block.textContent.trim().length === 0) {
    tr = tr.replaceWith(top, top + block.nodeSize, Fragment.from(nodes));
    end = top + nodes.reduce((n, p) => n + p.nodeSize, 0);
  } else {
    const after = block ? top + block.nodeSize : state.doc.content.size;
    tr = tr.insert(after, Fragment.from(nodes));
    end = after + nodes.reduce((n, p) => n + p.nodeSize, 0);
  }
  // A paragraph after the panel to go on writing in, when the panel ends the chapter.
  if (end >= tr.doc.content.size) tr = tr.insert(tr.doc.content.size, state.schema.nodes.paragraph.create());
  tr = tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(end + 1, tr.doc.content.size)))).scrollIntoView();
  editor.view.dispatch(tr);
  editor.commands.focus();
}

/** The step that rewrites the `index`th panel with `lines`, or null when it is gone. Only the run's first `own`
 * paragraphs are the panel's (the app counts them from the labels its System knows); any 【 】 lines the writer put
 * right after it stay, after the new panel. `own` left out: the whole run. */
export function replacePanelTr(state: EditorState, index: number, lines: readonly string[], entryId: string | null, own?: number): Transaction | null {
  const run = panelRuns(state.doc)[index];
  if (!run) return null;
  const count = own === undefined ? run.lines.length : Math.max(1, Math.min(own, run.lines.length));
  let to = run.from;
  for (let k = 0; k < count; k++) to += state.doc.nodeAt(to)!.nodeSize;
  const nodes = paragraphsOf(state.schema, lines, entryId ?? run.entryId);
  return state.tr.replaceWith(run.from, to, Fragment.from(nodes));
}

/** Rewrites the `index`th panel with `lines` (nothing happens when it is gone). */
export function replacePanel(editor: Editor, index: number, lines: readonly string[], entryId: string | null, own?: number): void {
  const tr = replacePanelTr(editor.state, index, lines, entryId, own);
  if (tr) editor.view.dispatch(tr);
}

const panelKey = new PluginKey<DecorationSet>('scriptorPanels');

/** Draws each panel as a box, with Edit on its first line. `onEdit(index, run)`: Edit was pressed. */
export function panelPlugin(onEdit: (index: number, run: PanelRun) => void): Plugin {
  const draw = (doc: PMNode): DecorationSet => {
    const decorations: Decoration[] = [];
    panelRuns(doc).forEach((run, index) => {
      let pos = run.from;
      run.lines.forEach((_, i) => {
        const node = doc.nodeAt(pos)!;
        const cls = ['sp-line', i === 0 ? 'sp-first' : '', i === run.lines.length - 1 ? 'sp-last' : ''].filter(Boolean).join(' ');
        decorations.push(Decoration.node(pos, pos + node.nodeSize, { class: cls }));
        if (i === 0) {
          decorations.push(
            Decoration.widget(
              pos + node.nodeSize - 1,
              () => {
                const b = document.createElement('button');
                b.className = 'sp-edit';
                b.type = 'button';
                b.contentEditable = 'false';
                b.textContent = 'Edit';
                b.setAttribute('aria-label', 'Edit this Status Panel');
                b.addEventListener('mousedown', (e) => e.preventDefault());
                b.addEventListener('click', (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEdit(index, run);
                });
                return b;
              },
              { side: 1, ignoreSelection: true, key: `sp-edit-${index}-${run.lines.join('|')}` },
            ),
          );
        }
        pos += node.nodeSize;
      });
    });
    return DecorationSet.create(doc, decorations);
  };
  return new Plugin({
    key: panelKey,
    state: {
      init: (_, state) => draw(state.doc),
      apply: (tr, value) => (tr.docChanged ? draw(tr.doc) : value),
    },
    props: {
      decorations: (state) => panelKey.getState(state),
    },
  });
}
