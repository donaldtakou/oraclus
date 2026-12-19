import { toast } from 'sonner';
import { Smartphone, Tv, Refrigerator, Bike } from 'lucide-react';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace } from '@/components/app/Workspace';

const nf = new Intl.NumberFormat('fr-FR');

const products = [
  { icon: Smartphone, name: 'Smartphone haut de gamme 256 Go', points: 180000, tag: 'Électronique' },
  { icon: Tv, name: 'Téléviseur Smart 4K 55 pouces', points: 240000, tag: 'Maison' },
  { icon: Refrigerator, name: 'Réfrigérateur double porte', points: 320000, tag: 'Électroménager' },
  { icon: Bike, name: 'Scooter urbain 125 cc', points: 850000, tag: 'Mobilité' },
];

const Shop = () => (
  <>
    <Workspace kicker="Boutique" title="Boutique intelligente" intro="Échangez le solde de votre portefeuille de revenus contre des articles (1 FCFA = 1 point).">
      <p className="mb-6 inline-flex rounded-sm border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground">Vitrine — échange bientôt disponible</p>
      <ul className="divide-y divide-border border-y border-border">
        {products.map(({ icon: Icon, name, points, tag }) => (
          <li key={name} className="grid grid-cols-[44px_1fr_auto] items-center gap-4 py-4 sm:grid-cols-[44px_1fr_160px_140px]">
            <span className="flex h-11 w-11 items-center justify-center rounded-sm bg-secondary"><Icon className="h-5 w-5 text-muted-foreground" strokeWidth={1.75} /></span>
            <div className="min-w-0"><p className="text-xs text-muted-foreground">{tag}</p><p className="truncate text-sm font-medium">{name}</p></div>
            <p className="num text-right text-sm font-semibold">{nf.format(points)} pts</p>
            <button onClick={() => toast.info("L'échange d'articles sera activé prochainement")}
              className="col-span-3 h-9 rounded-sm border border-border text-sm font-semibold text-muted-foreground hover:border-foreground/50 sm:col-span-1">Bientôt disponible</button>
          </li>
        ))}
      </ul>
    </Workspace>
    <BottomNavigation />
  </>
);

export default Shop;
