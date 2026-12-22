import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export function useKeyboardShortcuts(options: {
  onToggleCommandPalette: () => void;
  onFocusQuickCapture: () => void;
}) {
  const navigate = useNavigate();
  const gPressedAtRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey;

      // Cmd/Ctrl + K -> Command Palette
      if (isMod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        options.onToggleCommandPalette();
        return;
      }

      if (isEditableTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      const key = e.key.toLowerCase();

      // G then T/I/U/N/A navigation chord
      if (gPressedAtRef.current && Date.now() - gPressedAtRef.current < 1000) {
        gPressedAtRef.current = null;
        if (key === 't') {
          e.preventDefault();
          navigate('/today');
          return;
        }
        if (key === 'i') {
          e.preventDefault();
          navigate('/inbox');
          return;
        }
        if (key === 'u') {
          e.preventDefault();
          navigate('/upcoming');
          return;
        }
        if (key === 'n') {
          e.preventDefault();
          navigate('/notes');
          return;
        }
        if (key === 'a') {
          e.preventDefault();
          navigate('/analytics');
          return;
        }
      }

      if (key === 'g') {
        gPressedAtRef.current = Date.now();
        return;
      }

      if (key === 'n') {
        e.preventDefault();
        options.onFocusQuickCapture();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, options]);
}
