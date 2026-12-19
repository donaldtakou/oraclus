import { useState, useRef } from 'react';
import { Camera } from 'lucide-react';
import { Workspace, fieldClass } from '@/components/app/Workspace';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import BottomNavigation from '@/components/BottomNavigation';

const ProfileEdit = () => {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [isLoading, setIsLoading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || '');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      toast.error('Sélectionnez une image JPG ou PNG.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('L\'image ne doit pas dépasser 2 Mo');
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.type === 'image/png' ? 'png' : 'jpg';
      const filePath = `${user.id}/avatar.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      const url = `${publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: url })
        .eq('user_id', user.id).select('id').single();

      if (updateError) throw updateError;

      setAvatarUrl(url);
      await refreshProfile();
      toast.success('Photo de profil mise à jour !');
    } catch {
      toast.error('Envoi de la photo impossible. Vérifiez le fichier et votre connexion.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isLoading || uploading) return;
    if (!fullName.trim()) { toast.error('Saisissez votre nom complet.'); return; }

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName.trim() })
        .eq('user_id', user.id).select('id').single();

      if (error) throw error;
      
      await refreshProfile();
      toast.success('Profil mis à jour avec succès');
      navigate('/profile');
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    } finally {
      setIsLoading(false);
    }
  };

  const displayName = profile?.full_name || 'Utilisateur';
  const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <>
      <Workspace kicker="Paramètres" title="Informations personnelles" intro="Le nom doit correspondre au titulaire du compte Mobile Money utilisé pour les retraits.">
        <div className="grid grid-cols-1 max-w-4xl gap-10 sm:grid-cols-[180px_1fr]">
          <div>
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} aria-label="Changer la photo"
              className="group relative block h-32 w-32 overflow-hidden rounded-sm border border-border bg-secondary">
              {avatarUrl ? <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center font-display text-3xl font-bold">{initials}</span>}
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-background/85 py-1.5 text-xs font-medium">
                {uploading ? 'Envoi…' : <><Camera className="h-3.5 w-3.5" /> Changer</>}
              </span>
            </button>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png" onChange={handleAvatarUpload} className="hidden" />
            <p className="mt-2 text-xs text-muted-foreground">JPG ou PNG, 2 Mo max.</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="fullName" className="mb-2 block text-sm font-medium">Nom complet</label>
              <input id="fullName" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={fieldClass} placeholder="Votre nom complet" />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">Numéro de téléphone</label>
                <input type="text" value={profile?.phone_number || ''} disabled className={fieldClass + ' num cursor-not-allowed opacity-60'} aria-label="Numéro de téléphone" />
                <p className="mt-1.5 text-xs text-muted-foreground">Le numéro de téléphone ne peut pas être modifié</p>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium">Pays</label>
                <input type="text" value={profile?.country_code || ''} disabled className={fieldClass + ' cursor-not-allowed opacity-60'} aria-label="Pays" />
              </div>
            </div>
            <button type="submit" disabled={isLoading} className="h-12 rounded-sm bg-primary px-8 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
              {isLoading ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </form>
        </div>
      </Workspace>
      <BottomNavigation />
    </>
  );
};

export default ProfileEdit;
