import React, { useState, useMemo } from 'react';
import XLSX from 'xlsx-js-style';
import { Upload, Download, Search, Layers, FileSpreadsheet, Trash2, CheckCircle2, Filter } from 'lucide-react';
import { lerPlanilhaExcel } from '../utils/excelAdapter';
import { calcularSituacaoAluno } from '../utils/regrasAvaliacao';

export default function ConselhoClasse() {
  const [disciplinas, setDisciplinas] = useState([]);
  const [turmaSelecionada, setTurmaSelecionada] = useState('TODAS');
  const [busca, setBusca] = useState('');
  const [modoConselho, setModoConselho] = useState('final'); // 'final' ou 'parcial'
  const [apenasEmRisco, setApenasEmRisco] = useState(false);
  const [aprovadosConselho, setAprovadosConselho] = useState({});

  const handleImportarMultiplos = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const novasDisciplinas = [];

    for (const file of files) {
      try {
        const buffer = await file.arrayBuffer();
        const resultadoLeitura = lerPlanilhaExcel(buffer);

        const alunosLidos = Array.isArray(resultadoLeitura)
          ? resultadoLeitura
          : Array.isArray(resultadoLeitura?.alunos)
          ? resultadoLeitura.alunos
          : [];

        const metadados = resultadoLeitura?.metadados || {};

        const nomeFallback = file.name
          .replace(/\.xlsx?$/i, '')
          .replace(/_atualizado/i, '')
          .replace(/diario_/i, '')
          .replace(/_/g, ' ')
          .trim();

        const nomeDisciplina = String(metadados.disciplina || nomeFallback || 'Disciplina').trim();
        const totalAulasDisciplina = Number(metadados.totalAulas) > 0 ? Number(metadados.totalAulas) : 200;

        if (alunosLidos.length > 0) {
          novasDisciplinas.push({
            id: `${nomeDisciplina}-${Date.now()}-${Math.random()}`,
            nome: nomeDisciplina,
            totalAulas: totalAulasDisciplina,
            alunos: alunosLidos,
          });
        } else {
          alert(`Nenhum aluno encontrado no arquivo "${file.name}". Verifique as colunas RA e Nome.`);
        }
      } catch (err) {
        console.error(`Erro ao processar ${file.name}:`, err);
        alert(`Erro ao ler o arquivo "${file.name}".`);
      }
    }

    if (novasDisciplinas.length > 0) {
      setDisciplinas((prev) => [...prev, ...novasDisciplinas]);
    }
    e.target.value = '';
  };

  const removerDisciplina = (id) => {
    setDisciplinas((prev) => prev.filter((d) => d.id !== id));
  };

  const alternarAprovacaoConselho = (chaveRA) => {
    setAprovadosConselho((prev) => ({
      ...prev,
      [chaveRA]: !prev[chaveRA],
    }));
  };

  const matrizConsolidada = useMemo(() => {
    const mapaAlunos = new Map();

    disciplinas.forEach((disc) => {
      const lista = Array.isArray(disc.alunos) ? disc.alunos : [];
      lista.forEach((aluno) => {
        const raStr = String(aluno.ra || '').trim();
        const nomeStr = String(aluno.nome || '').trim();
        const turmaStr = String(aluno.turma || 'Geral').trim();
        const chaveRA = raStr || nomeStr;
        if (!chaveRA) return;

        if (!mapaAlunos.has(chaveRA)) {
          mapaAlunos.set(chaveRA, {
            chaveRA,
            ra: raStr,
            nome: nomeStr,
            turma: turmaStr,
            notasPorMateria: {},
            reprovacoes: 0,
            alertasParciais: 0,
          });
        }

        const registro = mapaAlunos.get(chaveRA);
        const situacao = calcularSituacaoAluno(aluno, {
          mediaMinima: 5.0,
          totalAulas: disc.totalAulas || 200,
          limiteFaltasPct: 25,
          modo: modoConselho,
        });

        registro.notasPorMateria[disc.nome] = {
          media: situacao.media,
          frequencia: situacao.frequencia,
          status: situacao.status,
          badgeClass: situacao.badgeClass,
        };

        if (situacao.status.startsWith('Reprovado')) registro.reprovacoes++;
        if (situacao.status.startsWith('Atenção') || situacao.status.startsWith('Alerta')) {
          registro.alertasParciais++;
        }
      });
    });

    return Array.from(mapaAlunos.values()).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [disciplinas, modoConselho]);

  const turmas = useMemo(() => {
    const unicas = new Set(matrizConsolidada.map((a) => a.turma));
    return ['TODAS', ...Array.from(unicas).sort()];
  }, [matrizConsolidada]);

  const alunosFiltrados = useMemo(() => {
    const termo = busca.toLowerCase();
    return matrizConsolidada.filter((a) => {
      const matchTurma = turmaSelecionada === 'TODAS' || a.turma === turmaSelecionada;
      const matchBusca =
        String(a.nome || '').toLowerCase().includes(termo) ||
        String(a.ra || '').toLowerCase().includes(termo);

      if (!matchTurma || !matchBusca) return false;

      if (apenasEmRisco) {
        if (modoConselho === 'final') return a.reprovacoes > 0 && !aprovadosConselho[a.chaveRA];
        return a.alertasParciais > 0;
      }

      return true;
    });
  }, [matrizConsolidada, turmaSelecionada, busca, apenasEmRisco, modoConselho, aprovadosConselho]);

  const exportarAtaConselho = () => {
    const linhas = alunosFiltrados.map((aluno) => {
      const aprovadoPeloConselho = Boolean(aprovadosConselho[aluno.chaveRA]);
      const linha = {
        RA: aluno.ra,
        Nome: aluno.nome,
        Turma: aluno.turma,
      };

      disciplinas.forEach((disc) => {
        const info = aluno.notasPorMateria[disc.nome];
        linha[disc.nome] = info ? `${info.media} (${info.status})` : '-';
      });

      if (modoConselho === 'final') {
        linha.Resultado_Final = aprovadoPeloConselho
          ? 'Aprovado pelo Conselho'
          : aluno.reprovacoes > 0
          ? `Reprovado (${aluno.reprovacoes} mat.)`
          : 'Aprovado';
      } else {
        linha.Status_Parcial_2Bim =
          aluno.alertasParciais > 0
            ? `Atenção (${aluno.alertasParciais} mat.)`
            : 'Satisfatório';
      }

      return linha;
    });

    const ws = XLSX.utils.json_to_sheet(linhas);
    ws['!cols'] = [
      { wch: 14 },
      { wch: 32 },
      { wch: 10 },
      ...disciplinas.map(() => ({ wch: 24 })),
      { wch: 24 },
    ];
    ws['!rows'] = [{ hpt: 26 }];

    const bordaFina = {
      top: { style: 'thin', color: { rgb: 'CBD5E1' } },
      bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
      left: { style: 'thin', color: { rgb: 'CBD5E1' } },
      right: { style: 'thin', color: { rgb: 'CBD5E1' } },
    };

    const range = XLSX.utils.decode_range(ws['!ref']);
    const ultimaColuna = range.e.c;

    for (let R = range.s.r; R <= range.e.r; ++R) {
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
        if (!cell) continue;

        if (R === 0) {
          cell.s = {
            font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
            fill: { fgColor: { rgb: '0F172A' } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: bordaFina,
          };
        } else {
          cell.s = {
            font: { name: 'Calibri', sz: 11, color: { rgb: '1E293B' }, bold: C === ultimaColuna },
            fill: { fgColor: { rgb: R % 2 === 0 ? 'F8FAFC' : 'FFFFFF' } },
            alignment: { horizontal: C === 1 ? 'left' : 'center', vertical: 'center' },
            border: bordaFina,
          };

          if (C === ultimaColuna) {
            const val = String(cell.v);
            if (val === 'Aprovado' || val === 'Satisfatório') {
              cell.s.fill = { fgColor: { rgb: 'DCFCE7' } };
              cell.s.font.color = { rgb: '166534' };
            } else if (val === 'Aprovado pelo Conselho') {
              cell.s.fill = { fgColor: { rgb: 'E0E7FF' } };
              cell.s.font.color = { rgb: '3730A3' };
            } else if (val.startsWith('Atenção')) {
              cell.s.fill = { fgColor: { rgb: 'FEF3C7' } };
              cell.s.font.color = { rgb: '92400E' };
            } else if (val.startsWith('Reprovado')) {
              cell.s.fill = { fgColor: { rgb: 'FEE2E2' } };
              cell.s.font.color = { rgb: '991B1B' };
            }
          }
        }
      }
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ata_Conselho');
    const prefixo = modoConselho === 'final' ? 'conselho_final' : 'conselho_2bim';
    XLSX.writeFile(wb, `${prefixo}_${turmaSelecionada}.xlsx`);
  };

  return (
    <div>
      {/* Cabeçalho da Área de Conselho */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600" />
              <span>Conselho de Classe Consolidado</span>
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Selecione as planilhas das disciplinas da turma. O sistema cruza as notas pelo RA automaticamente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => setModoConselho('parcial')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                  modoConselho === 'parcial'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2º Bimestre (Parcial)
              </button>
              <button
                onClick={() => setModoConselho('final')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                  modoConselho === 'final'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Fechamento Final
              </button>
            </div>

            <label className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium cursor-pointer transition shadow-sm">
              <Upload className="w-4 h-4" />
              <span>Adicionar Planilhas</span>
              <input
                type="file"
                multiple
                accept=".xlsx, .xls, .csv"
                onChange={handleImportarMultiplos}
                className="hidden"
              />
            </label>

            {alunosFiltrados.length > 0 && (
              <button
                onClick={exportarAtaConselho}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Exportar Ata</span>
              </button>
            )}
          </div>
        </div>

        {/* Lista de Matérias Carregadas */}
        {disciplinas.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
            {disciplinas.map((disc) => (
              <span
                key={disc.id}
                className="inline-flex items-center gap-2 bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                <span>{disc.nome}</span>
                <span className="text-[11px] text-slate-400">({disc.totalAulas} aulas)</span>
                <button
                  onClick={() => removerDisciplina(disc.id)}
                  className="text-slate-400 hover:text-rose-600 transition"
                  title="Remover matéria"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {disciplinas.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center max-w-xl mx-auto">
          <p className="text-slate-600 font-medium mb-1">Nenhuma matéria importada para o conselho</p>
          <p className="text-xs text-slate-400">
            Selecione os arquivos .xlsx salvos pelos professores na pasta da turma no OneDrive para visualizar o boletim consolidado.
          </p>
        </div>
      ) : (
        <>
          {/* Filtros */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 flex flex-col sm:flex-row gap-4 justify-between items-center">
            <div className="relative flex-1 w-full max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Buscar aluno ou RA no conselho..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
              <button
                onClick={() => setApenasEmRisco(!apenasEmRisco)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                  apenasEmRisco
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>
                  {modoConselho === 'final' ? 'Apenas Reprovados' : 'Apenas em Atenção'}
                </span>
              </button>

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

          {/* Tabela Matriz do Conselho */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold">
                    <th className="py-3.5 px-4">RA</th>
                    <th className="py-3.5 px-4">Aluno</th>
                    <th className="py-3.5 px-4">Turma</th>
                    {disciplinas.map((disc) => (
                      <th key={disc.id} className="py-3.5 px-4 text-center">
                        {disc.nome}
                      </th>
                    ))}
                    <th className="py-3.5 px-4 text-center">Deliberação / Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {alunosFiltrados.map((aluno) => {
                    const aprovadoPeloConselho = Boolean(aprovadosConselho[aluno.chaveRA]);

                    return (
                      <tr key={aluno.chaveRA} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4 font-mono text-xs text-slate-500">{aluno.ra}</td>
                        <td className="py-3 px-4 font-medium text-slate-800">{aluno.nome}</td>
                        <td className="py-3 px-4 text-slate-500">{aluno.turma}</td>

                        {disciplinas.map((disc) => {
                          const info = aluno.notasPorMateria[disc.nome];
                          return (
                            <td key={disc.id} className="py-3 px-4 text-center">
                              {info ? (
                                <span
                                  className={`inline-block px-2.5 py-1 rounded-md text-xs font-semibold border whitespace-nowrap ${info.badgeClass}`}
                                  title={`${info.status} | Frequência: ${info.frequencia}`}
                                >
                                  {info.media} • {info.status}
                                </span>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )}
                            </td>
                          );
                        })}

                        <td className="py-3 px-4 text-center">
                          {modoConselho === 'parcial' ? (
                            aluno.alertasParciais > 0 ? (
                              <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                Atenção ({aluno.alertasParciais} mat.)
                              </span>
                            ) : (
                              <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">
                                Satisfatório
                              </span>
                            )
                          ) : aprovadoPeloConselho ? (
                            <div className="inline-flex items-center gap-1.5">
                              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 border border-indigo-200">
                                Aprovado pelo Conselho
                              </span>
                              <button
                                onClick={() => alternarAprovacaoConselho(aluno.chaveRA)}
                                className="text-[11px] text-slate-400 hover:text-rose-600 underline"
                                title="Desfazer aprovação pelo conselho"
                              >
                                Desfazer
                              </button>
                            </div>
                          ) : aluno.reprovacoes > 0 ? (
                            <div className="flex flex-col items-center gap-1">
                              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                Reprovado ({aluno.reprovacoes} mat.)
                              </span>
                              <button
                                onClick={() => alternarAprovacaoConselho(aluno.chaveRA)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded border border-indigo-200 transition"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Aprovar pelo Conselho</span>
                              </button>
                            </div>
                          ) : (
                            <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">
                              Aprovado
                            </span>
                          )}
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
    </div>
  );
}