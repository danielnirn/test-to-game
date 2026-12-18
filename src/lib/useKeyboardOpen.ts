import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** Whether the on-screen keyboard is open. Always false on a computer, where there is none. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const viewport = window.visualViewport;
      if (!viewport) return;
      // A browser only tells by the visible area shrinking; its own toolbars take less than this.
      const measure = () => setOpen(window.innerHeight - viewport.height > 100);
      viewport.addEventListener('resize', measure);
      return () => viewport.removeEventListener('resize', measure);
    }
    // iPhone announces the keyboard before it moves, so the screen changes together with it.
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}
