import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  Eye,
  EyeOff,
  UserPlus,
  LogIn,
  LogOut,
  X,
  Phone,
  ShieldCheck,
  ArrowLeft,
  RotateCw,
  Lock,
  Globe,
  KeyRound
} from 'lucide-react';
import { UserProfile } from '../types';

interface CreateAccountScreenProps {
  currentUser: UserProfile | null;
  initialMode?: 'signup' | 'signin';
  allowClose?: boolean;
  onClose?: () => void;
  onCheckAvailability: (payload: {
    username: string;
    email: string;
    mobileNumber: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onCreateAccount: (payload: {
    fullName: string;
    username: string;
    email: string;
    mobileNumber: string;
    mobileVerified: boolean;
    password: string;
    avatar: string;
    isPrivate: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSignIn: (payload: {
    identifier: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRequestPasswordReset: (payload: {
    identifier: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    resetId?: string;
    username?: string;
    maskedTarget?: string;
    verificationCodePreview?: string;
  }>;
  onResetPassword: (payload: {
    resetId: string;
    otp: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSignOut?: () => void;
}

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+61', label: 'AU +61' },
  { code: '+971', label: 'AE +971' },
  { code: '+81', label: 'JP +81' },
  { code: '+49', label: 'DE +49' },
  { code: '+33', label: 'FR +33' },
  { code: '+65', label: 'SG +65' }
];

function normalizeDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function generateSixDigitOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export default function CreateAccountScreen({
  currentUser,
  initialMode = 'signup',
  allowClose = true,
  onClose,
  onCheckAvailability,
  onCreateAccount,
  onSignIn,
  onRequestPasswordReset,
  onResetPassword,
  onSignOut
}: CreateAccountScreenProps) {
  const [mode, setMode] = useState<'signup' | 'signin' | 'forgot'>(initialMode);
  const [signupStep, setSignupStep] = useState<'details' | 'otp'>('details');
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');

  // Sign up fields
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobileDigits, setMobileDigits] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState('');
  const [isPrivateAccount, setIsPrivateAccount] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // OTP verification state
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpNotice, setOtpNotice] = useState('');

  // Sign in fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Forgot password fields
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resetId, setResetId] = useState('');
  const [resetAccountUsername, setResetAccountUsername] = useState('');
  const [resetMaskedTarget, setResetMaskedTarget] = useState('');
  const [resetCodePreview, setResetCodePreview] = useState('');
  const [resetOtpInput, setResetOtpInput] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [forgotCooldown, setForgotCooldown] = useState(0);
  const [forgotNotice, setForgotNotice] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    setMode(initialMode);
    setSignupStep('details');
    setForgotStep('request');
    setError('');
    setOtpNotice('');
    setForgotNotice('');
  }, [initialMode]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  useEffect(() => {
    if (forgotCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setForgotCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [forgotCooldown]);

  useEffect(() => {
    if (mode === 'signup' && signupStep === 'otp') {
      const id = window.setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 50);
      return () => window.clearTimeout(id);
    }
  }, [mode, signupStep]);

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUsernameChange = (value: string) => {
    const cleaned = value.toLowerCase().replace(/[^a-z0-9._]/g, '');
    setUsername(cleaned);
  };

  const handleMobileChange = (value: string) => {
    const cleaned = normalizeDigits(value).slice(0, 15);
    setMobileDigits(cleaned);
  };

  const formattedMobile = `${countryCode} ${mobileDigits}`;

  const handleSendOtpStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOtpNotice('');

    const trimmedUsername = username.trim().replace(/^@+/, '');
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (mobileDigits.length < 7 || mobileDigits.length > 15) {
      setError('Please enter a valid mobile number (7 to 15 digits).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const check = await onCheckAvailability({
        username: trimmedUsername,
        email: trimmedEmail,
        mobileNumber: formattedMobile
      });
      if (!check.ok) {
        setError(check.error || 'Account details are already registered.');
        return;
      }

      const code = generateSixDigitOtp();
      setGeneratedOtp(code);
      setOtpDigits(['', '', '', '', '', '']);
      setOtpCooldown(30);
      setSignupStep('otp');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = () => {
    if (otpCooldown > 0) return;
    setError('');
    const code = generateSixDigitOtp();
    setGeneratedOtp(code);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpCooldown(30);
    setOtpNotice('A new 6-digit verification code has been generated.');
    otpInputRefs.current[0]?.focus();
  };

  const handleOtpDigitChange = (index: number, value: string) => {
    const digitsOnly = normalizeDigits(value);
    setError('');

    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (digitsOnly.length > 1) {
      const sliced = digitsOnly.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i += 1) {
          if (sliced[i] !== undefined) next[i] = sliced[i];
        }
        return next;
      });
      const focusIdx = Math.min(sliced.length, 5);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digitsOnly;
      return next;
    });

    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otpDigits[index]) {
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index] = '';
          return next;
        });
      } else if (index > 0) {
        otpInputRefs.current[index - 1]?.focus();
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index - 1] = '';
          return next;
        });
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = normalizeDigits(e.clipboardData.getData('text')).slice(0, 6);
    if (!pasted) return;
    setError('');
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOtpNotice('');

    const enteredOtp = otpDigits.join('');
    if (enteredOtp.length < 6) {
      setError('Please enter the complete 6-digit OTP code.');
      return;
    }
    if (enteredOtp !== generatedOtp) {
      setError('Incorrect OTP code. Please check the code and try again.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onCreateAccount({
        fullName: fullName.trim() || username.trim().replace(/^@+/, ''),
        username: username.trim().replace(/^@+/, ''),
        email: email.trim().toLowerCase(),
        mobileNumber: formattedMobile,
        mobileVerified: true,
        password,
        avatar,
        isPrivate: isPrivateAccount
      });
      if (!result.ok) {
        setError(result.error || 'Could not create account.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const rawIdentifier = loginIdentifier.trim();
    if (!rawIdentifier || !loginPassword) {
      setError('Enter your username, email, or mobile number and password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onSignIn({
        identifier: rawIdentifier,
        password: loginPassword
      });
      if (!result.ok) {
        setError(result.error || 'Invalid credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openForgotPasswordMode = () => {
    setError('');
    setForgotNotice('');
    setForgotIdentifier(loginIdentifier.trim());
    setResetId('');
    setResetAccountUsername('');
    setResetMaskedTarget('');
    setResetCodePreview('');
    setResetOtpInput('');
    setResetNewPassword('');
    setResetConfirmPassword('');
    setForgotStep('request');
    setMode('forgot');
  };

  const handleRequestResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setForgotNotice('');

    const raw = forgotIdentifier.trim();
    if (!raw) {
      setError('Enter your username, email, or mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onRequestPasswordReset({ identifier: raw });
      if (!result.ok || !result.resetId) {
        setError(result.error || 'No account found with those details.');
        return;
      }
      setResetId(result.resetId);
      setResetAccountUsername(result.username || '');
      setResetMaskedTarget(result.maskedTarget || '');
      setResetCodePreview(result.verificationCodePreview || '');
      setResetOtpInput('');
      setForgotCooldown(30);
      setForgotStep('reset');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendForgotCode = async () => {
    if (forgotCooldown > 0 || submitting) return;
    setError('');
    setForgotNotice('');
    setSubmitting(true);
    try {
      const result = await onRequestPasswordReset({ identifier: forgotIdentifier.trim() });
      if (!result.ok || !result.resetId) {
        setError(result.error || 'Could not generate a new verification code.');
        return;
      }
      setResetId(result.resetId);
      setResetAccountUsername(result.username || '');
      setResetMaskedTarget(result.maskedTarget || '');
      setResetCodePreview(result.verificationCodePreview || '');
      setResetOtpInput('');
      setForgotCooldown(30);
      setForgotNotice('A new 6-digit reset code has been generated.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setForgotNotice('');

    const cleanOtp = normalizeDigits(resetOtpInput);
    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    if (resetNewPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onResetPassword({
        resetId,
        otp: cleanOtp,
        newPassword: resetNewPassword
      });
      if (!result.ok) {
        setError(result.error || 'Unable to reset password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="create-account-screen"
      className="fixed inset-0 z-50 bg-zinc-50/95 dark:bg-black/95 backdrop-blur-md overflow-y-auto flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Top Brand Header */}
        <div className="px-6 pt-6 pb-4 border-b border-zinc-100 dark:border-zinc-900 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/Glossy_Chatmat_Colourful_Brush_Logo_8b219347.jpg"
                alt="Chatmat logo"
                id="auth-logo-icon"
                className="h-8 w-8 rounded-lg object-cover shrink-0 shadow-sm"
              />
              <span className="font-serif text-3xl font-bold leading-tight bg-gradient-to-r from-purple-600 via-pink-500 to-orange-500 bg-clip-text text-transparent">
                Chatmat
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              {mode === 'forgot'
                ? 'Verify your account and choose a new password'
                : mode === 'signin'
                  ? 'Sign in to your account or create a new one'
                  : 'Create your Chatmat account to connect & share'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {currentUser && onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                id="auth-signout-btn"
                className="min-h-[38px] px-3 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            )}

            {allowClose && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close account screen"
                id="create-account-close-btn"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/40">
          <button
            type="button"
            id="auth-tab-signup"
            onClick={() => {
              setMode('signup');
              setSignupStep('details');
              setError('');
              setOtpNotice('');
            }}
            className={`min-h-[44px] py-3 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'border-purple-600 text-purple-600 dark:text-purple-400 dark:border-purple-400 bg-white dark:bg-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <UserPlus className="h-4 w-4" /> Create Account
          </button>
          <button
            type="button"
            id="auth-tab-signin"
            onClick={() => {
              setMode('signin');
              setSignupStep('details');
              setForgotStep('request');
              setError('');
              setOtpNotice('');
              setForgotNotice('');
            }}
            className={`min-h-[44px] py-3 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
              mode === 'signin' || mode === 'forgot'
                ? 'border-purple-600 text-purple-600 dark:text-purple-400 dark:border-purple-400 bg-white dark:bg-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <LogIn className="h-4 w-4" /> Sign In
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div
              role="alert"
              id="create-account-error"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {mode === 'signup' ? (
            signupStep === 'details' ? (
              <form onSubmit={handleSendOtpStep} className="space-y-4" id="create-account-form">
                {/* Optional Profile Photo Upload */}
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    aria-label="Add profile photo"
                    className="relative h-16 w-16 rounded-full overflow-hidden p-0.5 bg-gradient-to-tr from-purple-600 via-pink-500 to-orange-500 shrink-0 cursor-pointer group"
                  >
                    <div className="h-full w-full rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-900 border-2 border-white dark:border-black flex items-center justify-center">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt="New account preview"
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Camera className="h-5 w-5 text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
                      )}
                    </div>
                  </button>

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    id="signup-avatar-file-input"
                    onChange={handleAvatarFileChange}
                  />

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Upload className="h-3.5 w-3.5" /> {avatar ? 'Change Photo' : 'Add Profile Photo'}
                      </button>
                      {avatar && (
                        <button
                          type="button"
                          onClick={() => setAvatar('')}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500">Optional — you can change this anytime.</p>
                  </div>
                </div>

                {/* Full Name */}
                <div className="space-y-1.5">
                  <label htmlFor="signup-full-name" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Full Name
                  </label>
                  <input
                    id="signup-full-name"
                    type="text"
                    required
                    maxLength={80}
                    placeholder="Your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {/* Username */}
                <div className="space-y-1.5">
                  <label htmlFor="signup-username" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Username
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-zinc-400">@</span>
                    <input
                      id="signup-username"
                      type="text"
                      required
                      maxLength={24}
                      placeholder="your_username"
                      value={username}
                      onChange={(e) => handleUsernameChange(e.target.value)}
                      className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl pl-8 pr-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                {/* Required Mobile Number */}
                <div className="space-y-1.5">
                  <label htmlFor="signup-mobile" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="signup-country-code"
                      aria-label="Country dial code"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-2.5 py-2.5 text-sm font-semibold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500 shrink-0"
                    >
                      {COUNTRY_CODES.map((item) => (
                        <option key={item.code} value={item.code}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1">
                      <Phone className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="signup-mobile"
                        type="tel"
                        inputMode="numeric"
                        required
                        minLength={7}
                        maxLength={15}
                        placeholder="9876543210"
                        value={mobileDigits}
                        onChange={(e) => handleMobileChange(e.target.value)}
                        className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Required — we will send a 6-digit OTP to verify your mobile number.
                  </p>
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label htmlFor="signup-email" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Email Address
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <label htmlFor="signup-password" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl pl-3.5 pr-11 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Account Privacy (Public / Private) */}
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Account Privacy
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      id="signup-privacy-public"
                      onClick={() => setIsPrivateAccount(false)}
                      className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        !isPrivateAccount
                          ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/30'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-950 dark:text-white">
                        <Globe className="h-3.5 w-3.5" /> Public
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">Anyone can see posts</p>
                    </button>

                    <button
                      type="button"
                      id="signup-privacy-private"
                      onClick={() => setIsPrivateAccount(true)}
                      className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        isPrivateAccount
                          ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/30'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-950 dark:text-white">
                        <Lock className="h-3.5 w-3.5" /> Private
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">Followers only</p>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  id="signup-send-otp-btn"
                  className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-bold cursor-pointer transition-colors"
                >
                  {submitting ? 'Checking details...' : 'Send OTP & Continue'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtpSubmit} className="space-y-5" id="otp-verification-form">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
                      <ShieldCheck className="h-5 w-5" />
                      <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                        Verify Mobile Number
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-500">
                      Enter the 6-digit OTP sent to{' '}
                      <span className="font-bold text-zinc-900 dark:text-zinc-100">{formattedMobile}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    id="otp-change-number-btn"
                    onClick={() => {
                      setSignupStep('details');
                      setError('');
                      setOtpNotice('');
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Change
                  </button>
                </div>

                {/* SMS Preview Card */}
                <div
                  id="otp-preview-banner"
                  className="rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/70 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                      Verification SMS Code
                    </p>
                    <p className="text-lg font-mono font-bold tracking-[0.25em] text-purple-950 dark:text-purple-100">
                      {generatedOtp}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpDigits(generatedOtp.split(''));
                      setError('');
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
                  >
                    Auto-fill
                  </button>
                </div>

                {otpNotice && (
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {otpNotice}
                  </p>
                )}

                {/* 6-Digit OTP Input Boxes */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Enter 6-Digit OTP
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {otpDigits.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          otpInputRefs.current[index] = el;
                        }}
                        id={`otp-digit-${index}`}
                        type="text"
                        inputMode="numeric"
                        autoComplete={index === 0 ? 'one-time-code' : 'off'}
                        maxLength={1}
                        aria-label={`OTP digit ${index + 1}`}
                        value={digit}
                        onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        onPaste={handleOtpPaste}
                        className="h-12 w-full text-center text-lg font-bold font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      />
                    ))}
                  </div>
                </div>

                {/* Resend Row */}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500">Didn&apos;t receive the code?</span>
                  <button
                    type="button"
                    id="otp-resend-btn"
                    disabled={otpCooldown > 0}
                    onClick={handleResendOtp}
                    className="min-h-[36px] px-2 font-bold inline-flex items-center gap-1.5 text-purple-600 dark:text-purple-400 disabled:text-zinc-400 dark:disabled:text-zinc-600 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend OTP'}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  id="signup-verify-otp-btn"
                  className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-bold cursor-pointer transition-colors"
                >
                  {submitting ? 'Verifying & Creating...' : 'Verify & Create Account'}
                </button>
              </form>
            )
          ) : mode === 'forgot' ? (
            forgotStep === 'request' ? (
              <form onSubmit={handleRequestResetSubmit} className="space-y-4" id="forgot-password-request-form">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
                      <KeyRound className="h-5 w-5" />
                      <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                        Forgot Password
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-500">
                      Enter your username, email, or mobile number to get a verification code.
                    </p>
                  </div>
                  <button
                    type="button"
                    id="forgot-back-signin-btn"
                    onClick={() => {
                      setMode('signin');
                      setError('');
                      setForgotNotice('');
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="forgot-identifier" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Username, Email, or Mobile Number
                  </label>
                  <input
                    id="forgot-identifier"
                    type="text"
                    required
                    placeholder="@username, email, or mobile number"
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  id="forgot-request-btn"
                  className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-bold cursor-pointer transition-colors"
                >
                  {submitting ? 'Searching account...' : 'Send Reset Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCompleteResetSubmit} className="space-y-4" id="forgot-password-reset-form">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
                      <ShieldCheck className="h-5 w-5" />
                      <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                        Create New Password
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-500">
                      Resetting password for{' '}
                      <span className="font-bold text-zinc-900 dark:text-zinc-100">
                        @{resetAccountUsername}
                      </span>
                      {resetMaskedTarget ? ` (${resetMaskedTarget})` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    id="forgot-change-account-btn"
                    onClick={() => {
                      setForgotStep('request');
                      setError('');
                      setForgotNotice('');
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Change
                  </button>
                </div>

                {resetCodePreview && (
                  <div
                    id="forgot-otp-preview-banner"
                    className="rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/70 px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                        Verification Code (Preview)
                      </p>
                      <p className="text-lg font-mono font-bold tracking-[0.25em] text-purple-950 dark:text-purple-100">
                        {resetCodePreview}
                      </p>
                    </div>
                    <button
                      type="button"
                      id="forgot-otp-autofill-btn"
                      onClick={() => {
                        setResetOtpInput(resetCodePreview);
                        setError('');
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
                    >
                      Auto-fill
                    </button>
                  </div>
                )}

                {forgotNotice && (
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {forgotNotice}
                  </p>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="forgot-otp-input" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                      6-Digit Verification Code
                    </label>
                    <button
                      type="button"
                      id="forgot-resend-btn"
                      disabled={forgotCooldown > 0 || submitting}
                      onClick={handleResendForgotCode}
                      className="text-xs font-bold inline-flex items-center gap-1 text-purple-600 dark:text-purple-400 disabled:text-zinc-400 dark:disabled:text-zinc-600 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <RotateCw className="h-3 w-3" />
                      {forgotCooldown > 0 ? `Resend in ${forgotCooldown}s` : 'Resend'}
                    </button>
                  </div>
                  <input
                    id="forgot-otp-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="Enter 6-digit code"
                    value={resetOtpInput}
                    onChange={(e) => setResetOtpInput(normalizeDigits(e.target.value).slice(0, 6))}
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm font-mono tracking-[0.2em] text-zinc-950 dark:text-white placeholder:text-zinc-400 placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="forgot-new-password" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="forgot-new-password"
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="At least 6 characters"
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl pl-3.5 pr-11 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((prev) => !prev)}
                      aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="forgot-confirm-password" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Confirm New Password
                  </label>
                  <input
                    id="forgot-confirm-password"
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Re-enter new password"
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  id="forgot-reset-submit-btn"
                  className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-bold cursor-pointer transition-colors"
                >
                  {submitting ? 'Updating Password...' : 'Update Password & Sign In'}
                </button>
              </form>
            )
          ) : (
            <div className="space-y-5">
              <form onSubmit={handleSignInSubmit} className="space-y-4" id="signin-form">
                <div className="space-y-1.5">
                  <label htmlFor="signin-identifier" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                    Username, Email, or Mobile Number
                  </label>
                  <input
                    id="signin-identifier"
                    type="text"
                    required
                    placeholder="@username, email, or mobile number"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="signin-password" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                      Password
                    </label>
                    <button
                      type="button"
                      id="signin-forgot-password-btn"
                      onClick={openForgotPasswordMode}
                      className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer py-0.5"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="signin-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      placeholder="Enter your password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl pl-3.5 pr-11 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  id="signin-submit-btn"
                  className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-bold cursor-pointer transition-colors"
                >
                  {submitting ? 'Signing In...' : 'Sign In'}
                </button>
              </form>

              {/* Bottom Switch to Create Account */}
              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-900 text-center space-y-2">
                <p className="text-xs text-zinc-500">
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    id="signin-to-signup-link"
                    onClick={() => {
                      setMode('signup');
                      setSignupStep('details');
                      setError('');
                      setOtpNotice('');
                    }}
                    className="font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                  >
                    Create Account
                  </button>
                </p>
                {!currentUser && allowClose && onClose && (
                  <button
                    type="button"
                    id="auth-continue-guest-btn"
                    onClick={onClose}
                    className="text-xs font-medium text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer transition-colors"
                  >
                    Browse as guest
                  </button>
                )}
              </div>
            </div>
          )}

          {mode === 'signup' && signupStep === 'details' && (
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-900 text-center space-y-2">
              <p className="text-xs text-zinc-500">
                Already have an account?{' '}
                <button
                  type="button"
                  id="signup-to-signin-link"
                  onClick={() => {
                    setMode('signin');
                    setSignupStep('details');
                    setError('');
                    setOtpNotice('');
                  }}
                  className="font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </p>
              {!currentUser && allowClose && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs font-medium text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer transition-colors"
                >
                  Browse as guest
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
