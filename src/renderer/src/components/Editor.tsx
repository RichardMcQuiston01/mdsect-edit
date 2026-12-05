import { markdown } from '@codemirror/lang-markdown';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { useEffect, useRef } from 'react';

interface EditorProps {
  /** A new key starts a fresh editor, with its own undo history. */
  documentKey: string;
  value: string;
  /**
   * The file's own line ending. CodeMirror splits and joins lines on it
   * only, so the text comes back with the endings it was given.
   */
  lineSeparator: '\n' | '\r\n';
  label: string;
  /** Text to put at the cursor. Each new `id` inserts once. */
  insertRequest: InsertRequest | null;
  onChange: (value: string) => void;
}

export interface InsertRequest {
  text: string;
  id: number;
}

export function Editor({
  documentKey,
  value,
  lineSeparator,
  label,
  insertRequest,
  onChange,
}: EditorProps) {
  const insertedIdRef = useRef(insertRequest?.id ?? 0);
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const callbacksRef = useRef({ onChange });
  const initialValueRef = useRef(value);

  useEffect(() => {
    callbacksRef.current = { onChange };
    initialValueRef.current = value;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: initialValueRef.current,
        extensions: [
          basicSetup,
          markdown(),
          EditorState.lineSeparator.of(lineSeparator),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': label }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              // sliceDoc joins lines with the line separator. doc.toString()
              // would always use LF and break CRLF files.
              callbacksRef.current.onChange(update.state.sliceDoc());
            }
          }),
        ],
      }),
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [documentKey, lineSeparator, label]);

  // Text changed outside the editor, such as by a section edit. Replace it
  // in one change, so Undo can take it back.
  useEffect(() => {
    const view = viewRef.current;
    if (view && view.state.sliceDoc() !== value) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
      });
    }
  }, [value]);

  // Replaces the selection, so it lands at the cursor and Undo removes it.
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !insertRequest || insertRequest.id === insertedIdRef.current) {
      return;
    }
    insertedIdRef.current = insertRequest.id;
    view.dispatch(view.state.replaceSelection(insertRequest.text));
    view.focus();
  }, [insertRequest]);

  return (
    <div
      ref={hostRef}
      data-testid="editor"
      className="editor-host min-h-0 flex-1 overflow-hidden"
    />
  );
}
