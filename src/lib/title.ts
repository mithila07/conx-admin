import { useEffect } from 'react';

/** The browser tab names the page: "Profile and security · ConX admin". */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · ConX admin`;
  }, [title]);
}
