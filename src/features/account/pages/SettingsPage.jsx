import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { Camera, KeyRound, Landmark, LogOut, Mail, MapPin, Store, Truck, User } from 'lucide-react';
import { accountApi, errorMessage } from '../../../shared/api';
import { useAuth } from '../../auth/hooks/useAuth';
import { Avatar, Button, ErrorState, Field, Input, Notice, PageHeader, Skeleton } from '../../../shared/ui';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { PasswordConfirmField } from '../../../shared/components/PasswordConfirmField';
import { formatDay } from '../../../shared/lib/format';
import { AddressBook, AddressLines } from '../components/AddressBook';
import { PayoutAccountForm } from '../components/PayoutAccountForm';
import { CourierPicker } from '../components/CourierPicker';
import { RESERVED_USERNAMES, USERNAME_RE, isValidPhone, nextUsernameChange } from '../lib/banks';

const TABS = [
  { value: 'profile', label: 'Profile', icon: User },
  { value: 'addresses', label: 'Addresses', icon: MapPin },
  { value: 'selling', label: 'Selling', icon: Store },
  { value: 'account', label: 'Account', icon: Mail },
];

function ProfileTab() {
  const { user, refreshUser } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef(null);
  const [name, setName] = useState(user.name ?? '');
  const [username, setUsername] = useState(user.username ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [errors, setErrors] = useState({});
  const [preview, setPreview] = useState(null);
  const [confirmUsername, setConfirmUsername] = useState(false);
  const lockedUntil = nextUsernameChange(user.usernameChangedAt);

  useEffect(() => {
    setName(user.name ?? '');
    setUsername(user.username ?? '');
    setPhone(user.phone ?? '');
  }, [user.name, user.username, user.phone]);

  const avatar = useMutation({
    mutationFn: (file) => accountApi.uploadAvatar(file),
    onSuccess: async () => {
      await refreshUser();
      qc.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Photo updated');
    },
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: () => setPreview(null),
  });

  const pickAvatar = (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.error('Use a JPG, PNG or WebP photo.');
    if (file.size > 5 * 1024 * 1024) return toast.error('Photos must be 5 MB or smaller.');
    setPreview(URL.createObjectURL(file));
    avatar.mutate(file);
    return undefined;
  };

  const cleanUsername = username.trim().toLowerCase();
  const usernameChanged = cleanUsername !== user.username;

  const save = useMutation({
    mutationFn: (body) => accountApi.updateProfile(body),
    onSuccess: async () => {
      await refreshUser();
      qc.invalidateQueries({ queryKey: ['profile'] });
      qc.invalidateQueries({ queryKey: ['seller-status'] });
      toast.success('Profile saved');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const buildBody = () => {
    const body = {};
    if (name.trim() !== (user.name ?? '')) body.name = name.trim();
    if (usernameChanged) body.username = cleanUsername;
    if (phone.replace(/[\s.-]/g, '') !== (user.phone ?? '')) body.phone = phone;
    return body;
  };

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (name.trim().length < 2) next.name = 'Name must be at least 2 characters';
    if (usernameChanged) {
      if (!USERNAME_RE.test(cleanUsername)) next.username = 'Use 3–20 lowercase letters, numbers or underscores';
      else if (RESERVED_USERNAMES.has(cleanUsername)) next.username = 'That username is reserved';
    }
    if (phone && !isValidPhone(phone)) next.phone = 'Enter a valid Indonesian mobile number (08…)';
    setErrors(next);
    if (Object.keys(next).length) return;
    const body = buildBody();
    if (!Object.keys(body).length) return toast('Nothing to save');
    if (body.username) return setConfirmUsername(true);
    save.mutate(body);
    return undefined;
  };

  return (
    <div className="space-y-6">
      <div className="card flex items-center gap-4 p-5">
        <div className="relative">
          {preview ? <img src={preview} alt="" className="h-20 w-20 rounded-full border-2 border-ink object-cover" /> : <Avatar user={user} size={80} />}
          <button type="button" onClick={() => fileRef.current?.click()} disabled={avatar.isPending} aria-label="Change photo" className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-lime shadow-pop-sm">
            <Camera size={16} />
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pickAvatar(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        <div className="min-w-0">
          <p className="font-display text-xl font-extrabold">{user.name}</p>
          <p className="text-sm text-dark-500">@{user.username}</p>
          <button type="button" className="mt-1 text-sm font-semibold underline underline-offset-2" onClick={() => fileRef.current?.click()} disabled={avatar.isPending}>
            {avatar.isPending ? 'Uploading…' : 'Change photo'}
          </button>
        </div>
      </div>

      <form noValidate onSubmit={submit} className="card space-y-5 p-5 sm:p-6">
        <Field label="Display name" error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} error={errors.name} />
        </Field>
        <Field
          label="Username"
          error={errors.username}
          hint={lockedUntil ? `You can change it again on ${formatDay(lockedUntil)}.` : 'Your shop link. 3–20 lowercase letters, numbers or underscores. You can change it once every 30 days.'}
        >
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-dark-400">@</span>
            <Input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))} maxLength={20} disabled={!!lockedUntil} className="pl-9" error={errors.username} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          </div>
          {usernameChanged && !errors.username && <p className="mt-1 text-xs font-semibold text-dark-600">New link: spillthebill.com/u/{cleanUsername}</p>}
        </Field>
        <Field label="Phone number" error={errors.phone} hint="Private. Used by couriers and support only.">
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" error={errors.phone} />
        </Field>
        <Button type="submit" loading={save.isPending}>Save profile</Button>
      </form>

      <ConfirmModal
        isOpen={confirmUsername}
        variant="warning"
        title={`Change to @${cleanUsername}?`}
        message={`Your old link stops working and you can't change your username again for 30 days.`}
        confirmLabel="Change username"
        onCancel={() => setConfirmUsername(false)}
        onConfirm={() => {
          setConfirmUsername(false);
          save.mutate(buildBody());
        }}
      />
    </div>
  );
}

function SellingTab() {
  const { isSeller } = useAuth();
  const { data: status, isLoading, error, refetch } = useQuery({ queryKey: ['seller-status'], queryFn: accountApi.sellerStatus, enabled: isSeller });

  if (!isSeller) {
    return (
      <div className="card-pop bg-lime p-6 sm:p-8">
        <Store size={28} />
        <h2 className="mt-3 text-2xl font-extrabold">Want to sell?</h2>
        <p className="mt-1 text-sm text-ink/80">Add your phone, pickup address, bank account and couriers — then list as many items as you like.</p>
        <Button to="/sell/setup" pop className="mt-5">Set up selling</Button>
      </div>
    );
  }
  if (isLoading) return <div className="space-y-3"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <div className="space-y-5">
      <section className="card p-5 sm:p-6">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-extrabold"><Landmark size={18} /> Bank account for withdrawals</h2>
        <p className="mb-4 text-sm text-dark-500">Withdrawals from your wallet are sent here.</p>
        <PayoutAccountForm current={status.payoutAccount} />
      </section>
      <section className="card p-5 sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold"><Truck size={18} /> Couriers</h2>
        <CourierPicker available={status.availableCouriers} selected={status.shippingCouriers} />
      </section>
      <section className="card p-5 sm:p-6">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><MapPin size={18} /> Pickup address</h2>
        {status.pickupAddress ? <AddressLines address={status.pickupAddress} /> : <Notice tone="amber">No pickup address — buyers cannot check out your items until you add one.</Notice>}
        <Link to="/settings/addresses" className="mt-3 inline-block text-sm font-semibold underline underline-offset-2">Manage addresses</Link>
      </section>
      {!Object.values(status.checklist).every(Boolean) && (
        <Notice tone="amber" title="Your seller setup is incomplete">
          <Link to="/sell/setup" className="underline">Finish setup</Link> so buyers can keep buying from you.
        </Notice>
      )}
    </div>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [errors, setErrors] = useState({});
  const change = useMutation({
    mutationFn: () => accountApi.changePassword(current, next),
    onSuccess: () => {
      toast.success('Password changed. Login buttons in older emails no longer work.');
      setCurrent(''); setNext(''); setAgain(''); setErrors({});
    },
    onError: (err) => {
      if (err?.response?.status === 403) setErrors({ current: errorMessage(err) });
      else setErrors({ next: errorMessage(err) });
    },
  });
  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!current) errs.current = 'Enter your current password.';
    if (next.length < 8) errs.next = 'Use at least 8 characters.';
    else if (next === current) errs.next = 'Pick a password you have not used here.';
    if (again !== next) errs.again = 'The passwords do not match.';
    setErrors(errs);
    if (!Object.keys(errs).length) change.mutate();
  };
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-extrabold"><KeyRound size={18} aria-hidden /> Change password</h2>
      <p className="mb-4 text-sm text-dark-500">Forgot it? Log out and use “Forgot password?” on the login screen.</p>
      <form noValidate onSubmit={submit} className="grid gap-4 sm:max-w-sm">
        <PasswordConfirmField label="Current password" hint="The one you use to log in now." value={current} onChange={setCurrent} error={errors.current} />
        <Field label="New password" error={errors.next}>
          <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} />
        </Field>
        <Field label="Repeat new password" error={errors.again}>
          <Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} error={errors.again} />
        </Field>
        <div><Button type="submit" loading={change.isPending}>Change password</Button></div>
      </form>
    </section>
  );
}

function AccountTab() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="space-y-5">
      <section className="card p-5 sm:p-6">
        <h2 className="mb-3 text-lg font-extrabold">Sign-in</h2>
        <p className="label">Email</p>
        <p className="font-semibold">{user.email}</p>
        <p className="hint">Buttons in our notification emails to this address log you in with one tap.</p>
      </section>
      <ChangePassword />
      <section className="card p-5 sm:p-6">
        <h2 className="mb-1 text-lg font-extrabold">Log out</h2>
        <p className="mb-4 text-sm text-dark-500">You will need your email and password to log back in.</p>
        <Button variant="outline" onClick={() => setConfirm(true)}><LogOut size={16} /> Log out</Button>
      </section>
      <ConfirmModal
        isOpen={confirm}
        variant="warning"
        title="Log out?"
        message="You can log back in any time."
        confirmLabel="Log out"
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          setConfirm(false);
          await logout();
          navigate('/');
        }}
      />
    </div>
  );
}

export default function SettingsPage() {
  const { tab = 'profile' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  if (!TABS.some((t) => t.value === tab)) return <Navigate to="/settings" replace />;
  if (!user) return null;
  const current = TABS.find((t) => t.value === tab);

  return (
    <div className="page max-w-4xl">
      <Helmet><title>{current.label} · Settings · Spill the Bill</title></Helmet>
      <PageHeader title="Settings" />
      <div className="grid gap-6 md:grid-cols-[200px_1fr]">
        <nav className="flex gap-2 overflow-x-auto scrollbar-hide md:flex-col" aria-label="Settings sections">
          {TABS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => navigate(value === 'profile' ? '/settings' : `/settings/${value}`)}
              aria-current={tab === value ? 'page' : undefined}
              className={clsx('flex flex-shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition-colors', tab === value ? 'bg-ink text-white' : 'hover:bg-dark-100')}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {tab === 'profile' && <ProfileTab />}
          {tab === 'addresses' && <AddressBook />}
          {tab === 'selling' && <SellingTab />}
          {tab === 'account' && <AccountTab />}
        </div>
      </div>
    </div>
  );
}
