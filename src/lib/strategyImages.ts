// One distinct real photograph per plan (Unsplash License, free commercial use).
import p1 from '@/assets/plans/plan-1.jpg';
import p2 from '@/assets/plans/plan-2.jpg';
import p3 from '@/assets/plans/plan-3.jpg';
import p4 from '@/assets/plans/plan-4.jpg';
import p5 from '@/assets/plans/plan-5.jpg';
import p6 from '@/assets/plans/plan-6.jpg';
import p7 from '@/assets/plans/plan-7.jpg';
import p8 from '@/assets/plans/plan-8.jpg';

// Robotique, électronique, laboratoire, entrepôt, logistique, data center, solaire, réseau électrique
const images = [p1, p2, p3, p4, p5, p6, p7, p8];
export const planImage = (i: number) => images[i % images.length];
