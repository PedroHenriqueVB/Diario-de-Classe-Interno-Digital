import React, { useState } from 'react';
import { UserCheck, FileSpreadsheet, ArrowRight } from 'lucide-react';

export default function TelaIdentificacao({ onConfirmar, professorInicial = '' }) {
  const [nome, setNome] = useState(professorInicial);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!nome.trim()) return;
    onConfirmar(nome.trim());
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 border border-slate-200">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-blue-600 p-2.5 rounded-xl">
            <FileSpreadsheet className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800">Diário de Classe Digital</h1>
            <p className="text-xs text-slate-500">Identificação Rápida • Sem Senha</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
              Seu Nome (Professor ou Coordenação)
            </label>
            <div className="relative">
              <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                required
                autoFocus
                placeholder="Ex: Prof. Carlos Silva"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Usado apenas para assinar as planilhas exportadas por você.
            </p>
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-4 rounded-lg text-sm transition shadow-sm"
          >
            <span>Acessar Diário</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}