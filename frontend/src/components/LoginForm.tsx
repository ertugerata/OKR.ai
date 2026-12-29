import { Loader2 } from 'lucide-react';
import { pb } from '../lib/pocketbase';

interface LoginFormProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({ isOpen, onClose, onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await pb.collection('users').authWithPassword(email, password);
      onLogin();
    } catch (err: any) {
      setError(err?.message || 'Giriş başarısız');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-zxl z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 w-full max-w-md">
        <h2 className="text-2xl font-bold text-slate-100 mb-6">Giriş Yap</h2>
        
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-200 text-sm">
            {error}
          </div>
        )}

        <form className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-2">E-posta</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-2">Şifre</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
            />
          </div>
          <button
            type="submit"
            onClick={handleLogin}
            disabled={loading}
            className={`w-full py-2 rounded-lg font-medium transition ${loading ? 'opacity-50 cursor-not-allowed' : 'bg-sky-600 hover:bg-sky-500 text-white'}`}
          >
            {loading ? (
              <Loader2 className="me-2 w-4 h-4 animate-spin" />
            ) : (
              'Giriş Yap'
            )}
          </button>
        </form>

        <p className="mt-4 text-xs text-slate-500">
          Yeni bir hesap oluşturmak için {''}
        </p>
        <button
          onClick={onClose}
          className="mt-4 text-sm text-slate-400 hover:text-slate-200"
        >
          {''}
        </button>
      </div>
    </div>
  );
}