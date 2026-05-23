import { useEffect } from 'react';

/**
 * Custom hook to set document title dynamically.
 * Automatically appends " | YourBrand Dashboard" suffix.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} | YourBrand Dashboard`;

    return () => {
      document.title = previousTitle;
    };
  }, [title]);
}
