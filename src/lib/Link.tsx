import { forwardRef } from "react";
import { Link as RouterLink, type LinkProps } from "react-router-dom";

type Props = Omit<LinkProps, "to"> & { href: string };

const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, ...props }, ref) {
  return <RouterLink ref={ref} to={href} {...props} />;
});

export default Link;
