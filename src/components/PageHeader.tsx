import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  right?: ReactNode;
}

const PageHeader = ({ title, right }: PageHeaderProps) => {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 lg:px-8">
        <button onClick={() => navigate(-1)} aria-label="Retour"
          className="-ml-2 flex h-9 w-9 items-center justify-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
          <ArrowLeft className="h-[18px] w-[18px]" />
        </button>
        <div className="flex items-center gap-2">
          <h1 className="font-display text-base font-semibold text-foreground">{title}</h1>
        </div>
        <div className="ml-auto flex items-center gap-2">{right}</div>
      </div>
    </header>
  );
};

export default PageHeader;
