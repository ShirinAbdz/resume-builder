import { useEffect, useRef } from 'react';
import { json } from '@codemirror/lang-json';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { Annotation, EditorState } from '@codemirror/state';
import { EditorView, placeholder } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import styles from './App.module.css';

const externalUpdate = Annotation.define<boolean>();
const theme = EditorView.theme({
  '&': { height: '100%', color: '#e6e9f4', backgroundColor: '#171c2d' },
  '.cm-scroller': {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontSize: '13px', lineHeight: '1.65',
  },
  '.cm-content': { padding: '15px 12px 24px 0', caretColor: '#aeb8ff' },
  '.cm-line': { paddingLeft: '12px' },
  '.cm-gutters': { backgroundColor: '#171c2d', color: '#98a3bf', border: 'none' },
  '.cm-lineNumbers .cm-gutterElement': { paddingLeft: '13px', paddingRight: '8px' },
  '.cm-activeLine': { backgroundColor: '#252c44' },
  '.cm-activeLineGutter': { backgroundColor: '#252c44', color: '#bec8ff' },
  '.cm-foldGutter': { color: '#a3aecd' },
  '&.cm-focused': { outline: 'none' },
  '&.cm-focused .cm-cursor': { borderLeftColor: '#aeb8ff' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: '#454c7c !important' },
  '.cm-matchingBracket': { backgroundColor: '#3e4772', color: '#fff' },
  '.cm-panels, .cm-panel.cm-search': { color: '#e6e9f4', backgroundColor: '#252c44' },
  '.cm-textfield, .cm-button': { color: '#f1f3fc', background: '#343e62', borderColor: '#6371a3' },
}, { dark: true });
const highlighting = HighlightStyle.define([
  { tag: tags.propertyName, color: '#aebdff' },
  { tag: tags.string, color: '#a6dfc7' },
  { tag: [tags.number, tags.bool, tags.null], color: '#ffcb9c' },
  { tag: [tags.bracket, tags.punctuation], color: '#c7cee5' },
]);

export default function Editor({ source, onChange }: { source: string; onChange: (value: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const initial = useRef(source);

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initial.current,
        extensions: [
          basicSetup, json(), theme, syntaxHighlighting(highlighting), EditorView.lineWrapping,
          placeholder('Paste your resume JSON here'),
          EditorView.contentAttributes.of({ 'aria-label': 'Resume JSON', spellcheck: 'false' }),
          EditorView.updateListener.of(update => {
            if (update.docChanged && !update.transactions.some(transaction => transaction.annotation(externalUpdate))) {
              onChange(update.state.doc.toString());
            }
          }),
        ],
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, [onChange]);

  useEffect(() => {
    const editor = view.current;
    if (!editor || source === editor.state.doc.toString()) return;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: source },
      annotations: externalUpdate.of(true),
      selection: { anchor: 0 },
      scrollIntoView: true,
    });
  }, [source]);

  return <div ref={host} className={styles.codeHost} />;
}
