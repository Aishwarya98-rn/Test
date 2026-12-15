import { useCallback, useMemo } from "react";
import { useRouter } from "next/router";

export function useNavigate() {
  const router = useRouter();
  return useCallback(
    (to, options = {}) => {
      if (!to) return;
      if (options.replace) {
        router.replace(to);
      } else {
        router.push(to);
      }
    },
    [router]
  );
}

export function useLocation() {
  const router = useRouter();
  return useMemo(() => {
    const asPath = router.asPath || router.pathname || "/";
    const qIdx = asPath.indexOf("?");
    const pathname = qIdx >= 0 ? asPath.slice(0, qIdx) : asPath;
    const search = qIdx >= 0 ? asPath.slice(qIdx) : "";
    return { pathname, search };
  }, [router.asPath, router.pathname]);
}

export function useSearchParams() {
  const { search } = useLocation();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  return [params];
}
