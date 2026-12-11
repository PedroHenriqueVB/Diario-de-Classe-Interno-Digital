import React, { useState, useMemo, useEffect } from 'react';
import { Upload, Download, Search, Users, CheckCircle, AlertTriangle, XCircle, FileSpreadsheet, FileDown, BookOpen, Layers, UserCheck, LogOut, RefreshCw } from 'lucide-react';
import { lerPlanilhaExcel, exportarPlanilhaExcel, gerarPlanilhaModelo, sincronizarListaAlunos } from './utils/excelAdapter';
import { calcularSituacaoAluno } from './utils/regrasAvaliacao';
import ConselhoClasse from './components/ConselhoClasse';
import TelaIdentificacao from './components/TelaIdentificacao';

export default function App() {
  const [professor, setProfessor] = useState(() => localStorage.getItem('diario_professor') || '');
  const [disciplina, setDisciplina] = useState(() => localStorage.getItem('diario_disciplina') || '');
  const [totalAulas, setTotalAulas] = useState(() => {
    const salvo = Number(localStorage.getItem('diario_total_aulas'));
    return salvo > 0 ? salvo : 200;
  });
  const [identificado, setIdentificado] = useState(() => Boolean(localStorage.getItem('diario_professor')));

  const [abaAtiva, setAbaAtiva] = useState('diario');
  const [alunos, setAlunos] = useState(() => {
    try {
      const salvo = localStorage.getItem('diario_rascunho_alunos');
      const parsed = salvo ? JSON.parse(salvo) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [turmaSelecionada, setTurmaSelecionada] = useState('TODAS');
  const [busca, setBusca] = useState('');

  useEffect(() => {
    localStorage.setItem('diario_rascunho_alunos', JSON.stringify(alunos));
    localStorage.setItem('diario_disciplina', disciplina);
    localStorage.setItem('diario_professor', professor);
    if (Number(totalAulas) > 0) {
      localStorage.setItem('diario_total_aulas', String(totalAulas));
    }
  }, [alunos, disciplina, professor, totalAulas]);

  const turmas = useMemo(() => {
    const unicas = new Set(alunos.map((a) => a.turma));
    return ['TODAS', ...Array.from(unicas).sort()];
  }, [alunos]);

  const alunosFiltrados = useMemo(() => {
    return alunos.filter((a) => {
      const matchTurma = turmaSelecionada === 'TODAS' || a.turma === turmaSelecionada;
      const matchBusca =
        (a.nome || '').toLowerCase().includes(busca.toLowerCase()) ||
        (a.ra || '').toLowerCase().includes(busca.toLowerCase());
      return matchTurma && matchBusca;
    });
  }, [alunos, turmaSelecionada, busca]);

  const aulasBaseCalculo = Number(totalAulas) > 0 ? Number(totalAulas) : 200;

  const resumo = useMemo(() => {
    let aprovados = 0, cursando = 0, reprovados = 0;
    alunosFiltrados.forEach((a) => {
      const { status } = calcularSituacaoAluno(a, {
        mediaMinima: 5.0,
        totalAulas: aulasBaseCalculo,
        limiteFaltasPct: 25,
      });
      if (status.startsWith('Aprovado')) aprovados++;
      else if (status.startsWith('Reprovado')) reprovados++;
      else cursando++;
    });
    return { total: alunosFiltrados.length, aprovados, cursando, reprovados };
  }, [alunosFiltrados, aulasBaseCalculo]);

  if (!identificado) {
    return (
      <TelaIdentificacao
        onConfirmar={(nomeProf) => {
          setProfessor(nomeProf);
          setIdentificado(true);
        }}
        professorInicial={professor}
      />
    );
  }

  const handleImportarExcel = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const { alunos: dadosFormatados, metadados } = lerPlanilhaExcel(evt.target.result);
      setAlunos(dadosFormatados);

      const discDetectada = metadados.disciplina || file.name.replace(/\.xlsx?$/i, '').replace(/_/g, ' ');
      setDisciplina(discDetectada);
      if (metadados.totalAulas && Number(metadados.totalAulas) > 0) {
        setTotalAulas(Number(metadados.totalAulas));
      }
      setTurmaSelecionada('TODAS');
    };
    reader.readAsArrayBuffer(file);
  };

  const handleSincronizarBase = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const { alunosAtualizados, novosAdicionados } = sincronizarListaAlunos(alunos, evt.target.result);
      setAlunos(alunosAtualizados);
      alert(
        novosAdicionados > 0
          ? `Sincronização concluída! ${novosAdicionados} aluno(s) novo(s) adicionado(s) sem alterar as notas existentes.`
          : 'Lista sincronizada! Nenhum aluno novo encontrado na planilha da secretaria.'
      );
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const carregarDadosExemplo = () => {
    setAlunos([
      { id: '10928374', ra: '10928374', nome: 'Ana Clara Souza', turma: '3º A', b1: 8.5, b2: 7.0, b3: 9.0, b4: 8.0, faltas: 4 },
      { id: '10928375', ra: '10928375', nome: 'Bruno Henrique Lima', turma: '3º A', b1: 4.0, b2: 4.5, b3: 5.0, b4: 4.0, faltas: 16 },
      { id: '10928376', ra: '10928376', nome: 'Carlos Eduardo Santos', turma: '3º A', b1: 6.0, b2: 7.0, b3: 6.5, b4: 7.0, faltas: 56 },
      { id: '10928380', ra: '10928380', nome: 'Daniela Oliveira', turma: '3º B', b1: 6.5, b2: 7.5, b3: '', b4: '', faltas: 0 },
      { id: '10928381', ra: '10928381', nome: 'Eduardo Martins', turma: '3º B', b1: 2.0, b2: 2.5, b3: '', b4: '', faltas: 8 },
    ]);
    setDisciplina('Matemática');
    setTotalAulas(200);
  };

  const atualizarCampo = (id, campo, valor) => {
    setAlunos((prev) =>
      prev.map((aluno) => {
        if (aluno.id !== id) return aluno;
        if (valor === '') return { ...aluno, [campo]: '' };

        const num = Number(valor);
        if (campo !== 'faltas' && (num < 0 || num > 10)) return aluno;
        if (campo === 'faltas' && num < 0) return aluno;
        return { ...aluno, [campo]: num };
      })
    );
  };

  const handleKeyDown = (e, rowIndex, colName) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextInput = document.querySelector(`input[data-cell="${rowIndex + 1}-${colName}"]`);
      if (nextInput) {
        nextInput.focus();
        nextInput.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevInput = document.querySelector(`input[data-cell="${rowIndex - 1}-${colName}"]`);
      if (prevInput) {
        prevInput.focus();
        prevInput.select();
      }
    }
  };

  return (
    <div className="min-h-screen text-slate-800">
      <header className="bg-slate-900 text-white px-6 py-4 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <FileSpreadsheet className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">Diário de Classe Digital</h1>
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{professor}</span>
                  <button
                    onClick={() => setIdentificado(false)}
                    className="text-slate-400 hover:text-white underline ml-1 inline-flex items-center gap-1"
                    title="Trocar professor identificado"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Trocar</span>
                  </button>
                </div>
              </div>
            </div>

            <nav className="flex bg-slate-800 p-1 rounded-lg border border-slate-700">
              <button
                onClick={() => setAbaAtiva('diario')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  abaAtiva === 'diario' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Diário do Professor</span>
              </button>
              <button
                onClick={() => setAbaAtiva('conselho')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  abaAtiva === 'conselho' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Conselho de Classe</span>
              </button>
            </nav>
          </div>

          {abaAtiva === 'diario' && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={gerarPlanilhaModelo}
                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 transition"
              >
                <FileDown className="w-4 h-4 text-slate-400" />
                <span>Planilha Modelo</span>
              </button>

              <label className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer transition">
                <Upload className="w-4 h-4 text-blue-400" />
                <span>Abrir Planilha (.xlsx)</span>
                <input type="file" accept=".xlsx, .xls, .csv" onChange={handleImportarExcel} className="hidden" />
              </label>

              <label
                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-2 rounded-lg text-xs font-medium text-amber-300 cursor-pointer transition"
                title="Importar lista atualizada da secretaria para adicionar alunos transferidos sem apagar notas"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sincronizar Lista</span>
                <input type="file" accept=".xlsx, .xls, .csv" onChange={handleSincronizarBase} className="hidden" />
              </label>

              {alunos.length > 0 && (
                <button
                  onClick={() =>
                    exportarPlanilhaExcel(alunosFiltrados, {
                      disciplina,
                      professor,
                      turma: turmaSelecionada,
                      totalAulas: aulasBaseCalculo,
                    })
                  }
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 px-4 py-2 rounded-lg text-sm font-medium transition shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>Salvar Diário</span>
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {abaAtiva === 'conselho' ? (
          <ConselhoClasse />
        ) : alunos.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center max-w-xl mx-auto mt-10 shadow-sm">
            <div className="bg-blue-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileSpreadsheet className="w-8 h-8 text-blue-600" />
            </div>
            <h2 className="text-xl font-semibold text-slate-800 mb-2">Olá, {professor}!</h2>
            <p className="text-sm text-slate-500 mb-6">
              Importe a planilha da sua disciplina disponibilizada pela secretaria para começar a lançar as notas.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <label className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition">
                <Upload className="w-4 h-4" />
                <span>Selecionar Arquivo Excel</span>
                <input type="file" accept=".xlsx, .xls, .csv" onChange={handleImportarExcel} className="hidden" />
              </label>
              <button
                onClick={carregarDadosExemplo}
                className="px-5 py-2.5 rounded-lg text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
              >
                Testar com Dados de Exemplo
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-blue-50 text-blue-600 rounded-lg"><Users className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs text-slate-500 font-medium">Total de Alunos</p>
                  <p className="text-2xl font-bold">{resumo.total}</p>
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg"><CheckCircle className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs text-slate-500 font-medium">Aprovados</p>
                  <p className="text-2xl font-bold text-emerald-600">{resumo.aprovados}</p>
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-slate-100 text-slate-600 rounded-lg"><AlertTriangle className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs text-slate-500 font-medium">Sem Nota / Cursando</p>
                  <p className="text-2xl font-bold text-slate-700">{resumo.cursando}</p>
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-rose-50 text-rose-600 rounded-lg"><XCircle className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs text-slate-500 font-medium">Reprovados</p>
                  <p className="text-2xl font-bold text-rose-600">{resumo.reprovados}</p>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 flex flex-col lg:flex-row gap-4 justify-between items-center">
              <div className="relative flex-1 w-full max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Buscar por nome ou RA..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
                <button
                  onClick={() => {
                    const nova = window.prompt('Digite o nome da disciplina:', disciplina);
                    if (nova !== null && nova.trim() !== '') setDisciplina(nova.trim());
                  }}
                  title="Clique para editar o nome da disciplina"
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold transition cursor-pointer"
                >
                  Disciplina: {disciplina || 'Definir matéria...'} ✎
                </button>

                <div
                  className={`flex items-center gap-1.5 border rounded-lg px-2.5 py-1 transition ${
                    !totalAulas ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'
                  }`}
                  title="Quantidade total de aulas dadas/previstas no ano para calcular o limite de 25% de faltas"
                >
                  <label htmlFor="input-total-aulas" className="text-xs text-slate-600 font-medium">
                    Aulas dadas:
                  </label>
                  <input
                    id="input-total-aulas"
                    type="number"
                    min="1"
                    max="1000"
                    placeholder="200"
                    value={totalAulas}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTotalAulas(val === '' ? '' : Math.max(1, Number(val)));
                    }}
                    onBlur={() => {
                      if (!totalAulas || Number(totalAulas) <= 0) setTotalAulas(200);
                    }}
                    className="w-16 text-center text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded py-1 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm text-slate-500 font-medium">Turma:</span>
                  <select
                    value={turmaSelecionada}
                    onChange={(e) => setTurmaSelecionada(e.target.value)}
                    className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {turmas.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold">
                      <th className="py-3.5 px-4">RA</th>
                      <th className="py-3.5 px-4">Aluno</th>
                      <th className="py-3.5 px-4">Turma</th>
                      <th className="py-3.5 px-2 text-center w-20">1º Bim</th>
                      <th className="py-3.5 px-2 text-center w-20">2º Bim</th>
                      <th className="py-3.5 px-2 text-center w-20">3º Bim</th>
                      <th className="py-3.5 px-2 text-center w-20">4º Bim</th>
                      <th className="py-3.5 px-2 text-center w-20">Faltas</th>
                      <th className="py-3.5 px-3 text-center">Freq.</th>
                      <th className="py-3.5 px-3 text-center">Média</th>
                      <th className="py-3.5 px-4 text-center">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {alunosFiltrados.map((aluno, rowIndex) => {
                      const { media, frequencia, status, badgeClass } = calcularSituacaoAluno(aluno, {
                        mediaMinima: 5.0,
                        totalAulas: aulasBaseCalculo,
                        limiteFaltasPct: 25,
                      });
                      return (
                        <tr key={aluno.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-3 px-4 font-mono text-xs text-slate-500">{aluno.ra}</td>
                          <td className="py-3 px-4 font-medium text-slate-800">{aluno.nome}</td>
                          <td className="py-3 px-4 text-slate-500">{aluno.turma}</td>

                          {['b1', 'b2', 'b3', 'b4'].map((bim) => (
                            <td key={bim} className="py-2 px-2 text-center">
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                max="10"
                                data-cell={`${rowIndex}-${bim}`}
                                value={aluno[bim]}
                                onChange={(e) => atualizarCampo(aluno.id, bim, e.target.value)}
                                onKeyDown={(e) => handleKeyDown(e, rowIndex, bim)}
                                className="w-16 text-center py-1 border border-slate-200 rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                              />
                            </td>
                          ))}

                          <td className="py-2 px-2 text-center">
                            <input
                              type="number"
                              min="0"
                              data-cell={`${rowIndex}-faltas`}
                              value={aluno.faltas}
                              onChange={(e) => atualizarCampo(aluno.id, 'faltas', e.target.value)}
                              onKeyDown={(e) => handleKeyDown(e, rowIndex, 'faltas')}
                              className="w-16 text-center py-1 border border-slate-200 rounded focus:outline-none focus:border-blue-500"
                            />
                          </td>

                          <td className="py-3 px-3 text-center text-xs font-medium text-slate-600">{frequencia}</td>
                          <td className="py-3 px-3 text-center font-bold text-slate-700">{media}</td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold border ${badgeClass}`}>
                              {status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}