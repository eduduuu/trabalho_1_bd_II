import React from 'react';
import { Database, Network, Table, Code2, Layers, Cpu, Server, BookOpen, RefreshCw } from 'lucide-react';

export function Navbar({ activeTab, setActiveTab, status, switching, onToggleAdapter }) {
  const isPostgres = status?.type === 'postgres' || (status?.adapter && status.adapter.includes('PostgreSQL'));

  return (
    <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300">
              <Network className="h-5 w-5" />
            </div>
            <div>
              <span className="font-semibold text-base text-white tracking-tight flex items-center gap-2">
                GraphBench <span className="text-[11px] bg-slate-800 text-slate-400 font-normal px-2 py-0.5 rounded border border-slate-700">BD II</span>
              </span>
              <p className="text-xs text-slate-400">Banco de Dados de Processamento de Grafos</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'dashboard'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Cpu className="h-4 w-4" />
              Dashboard
            </button>

            <button
              onClick={() => setActiveTab('crud')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'crud'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Table className="h-4 w-4" />
              CRUD de Entidades
            </button>

            <button
              onClick={() => setActiveTab('complex')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'complex'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Database className="h-4 w-4" />
              Buscas Complexas
            </button>

            <button
              onClick={() => setActiveTab('about')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'about'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Sobre o Projeto
            </button>
          </nav>

          {/* Database Adapter Status & Switcher */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-xs">
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  status?.connected ? 'bg-emerald-400' : 'bg-rose-400'
                }`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${
                  status?.connected ? 'bg-emerald-500' : 'bg-rose-500'
                }`}></span>
              </span>
              <span className="text-slate-300 font-medium">
                {status?.adapter || 'Conectando...'}
              </span>
            </div>

            {onToggleAdapter && (
              <button
                type="button"
                disabled={switching}
                onClick={() => onToggleAdapter(isPostgres ? 'mongodb' : 'postgres')}
                title={`Alternar para ${isPostgres ? 'MongoDB (NoSQL)' : 'PostgreSQL (Neon)'}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors border border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 ${
                  switching ? 'opacity-50 cursor-wait' : ''
                }`}
              >
                <RefreshCw className={`h-3 w-3 ${switching ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Mudar para</span> {isPostgres ? 'MongoDB' : 'PostgreSQL'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile nav */}
      <div className="md:hidden flex overflow-x-auto px-4 py-2 gap-2 border-t border-slate-800 bg-slate-900 text-xs">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`px-3 py-1 rounded-md ${activeTab === 'dashboard' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
        >
          Dashboard
        </button>
        <button
          onClick={() => setActiveTab('crud')}
          className={`px-3 py-1 rounded-md ${activeTab === 'crud' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
        >
          CRUD
        </button>
        <button
          onClick={() => setActiveTab('complex')}
          className={`px-3 py-1 rounded-md ${activeTab === 'complex' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
        >
          Buscas Complexas
        </button>
        <button
          onClick={() => setActiveTab('about')}
          className={`px-3 py-1 rounded-md ${activeTab === 'about' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
        >
          Sobre o Projeto
        </button>
      </div>
    </header>
  );
}
