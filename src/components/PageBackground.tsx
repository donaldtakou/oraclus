interface PageBackgroundProps {
  image?: string;
  opacity?: string;
}

// Plain, quiet page backdrop: no decorative imagery behind functional screens.
const PageBackground = (_props: PageBackgroundProps) => (
  <div className="pointer-events-none fixed inset-0 z-0 bg-background" />
);

export default PageBackground;
