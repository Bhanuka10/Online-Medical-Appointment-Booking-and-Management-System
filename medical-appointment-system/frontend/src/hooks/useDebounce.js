import { useEffect, useState } from 'react';
/**
* Returns `value` after it has stopped changing for `delay` milliseconds.
* Used by search boxes so the server is not called on every key press.
*
* @param value the value to watch (for example the search text)
* @param delay waiting time in milliseconds (default 350)
*/
export function useDebounce(value, delay = 350) {
const [debounced, setDebounced] = useState(value);
useEffect(() => {
const timer = setTimeout(() => setDebounced(value), delay);
return () => clearTimeout(timer);
}, [value, delay]);
return debounced;
}