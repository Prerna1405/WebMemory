import { Link } from 'react-router-dom';
import { Compass, ArrowLeft } from 'lucide-react';
import { WebMemoryLogo } from '@/components/branding/WebMemoryLogo';

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
      <div className="absolute h-80 w-80 rounded-full bg-violet-600/20 blur-[120px] pointer-events-none" />
      <WebMemoryLogo size="lg" className="mb-8 relative z-10" />
      <div className="glass rounded-3xl p-10 max-w-md w-full relative z-10">
        <div className="h-14 w-14 mx-auto rounded-2xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300 mb-4">
          <Compass className="h-7 w-7" />
        </div>
        <div className="text-6xl font-bold font-display gradient-text">404</div>
        <h1 className="text-xl font-semibold text-white mt-2">Lost in the knowledge graph</h1>
        <p className="text-sm text-slate-400 mt-2 mb-6">
          This node does not exist in your WebMemory map.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link to="/dashboard" className="btn-primary text-sm">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <Link to="/" className="btn-secondary text-sm">Home</Link>
        </div>
      </div>
    </div>
  );
}
