import XLSX from 'xlsx-js-style';
import { calcularSituacaoAluno } from './regrasAvaliacao';

const MAPA_COLUNAS = {
  ra: ['RA', 'ra', 'Matricula', 'MATRICULA', 'Codigo', 'RM', 'rm'],
  nome: ['Nome', 'nome', 'Aluno', 'ALUNO', 'Nome_Aluno', 'Estudante'],
  turma: ['Turma', 'turma', 'Serie', 'SERIE', 'Classe', 'Ano'],
};

function extrairCampo(row, possiveisChaves, padrao = '') {
  for (const chave of possiveisChaves) {
    if (row[chave] !== undefined && row[chave] !== null && String(row[chave]).trim() !== '') {
      return String(row[chave]).trim();
    }
  }
  return padrao;
}

function extrairNumero(valor) {
  if (valor === undefined || valor === null || String(valor).trim() === '') return '';
  const normalizado = String(valor).replace(',', '.').trim();
  const num = Number(normalizado);
  return isNaN(num) ? '' : num;
}

export function lerPlanilhaExcel(arrayBuffer) {
  try {
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    let dadosBrutos = [];

    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      const linhas = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
      if (linhas.length > 0) {
        dadosBrutos = linhas;
        break;
      }
    }

    const linhasValidas = dadosBrutos.filter((row) =>
      Object.values(row).some((v) => String(v).trim() !== '')
    );

    const primeiraLinha = linhasValidas[0] || {};
    const metadados = {
      disciplina: primeiraLinha.Disciplina ? String(primeiraLinha.Disciplina).trim() : '',
      professor: primeiraLinha.Professor ? String(primeiraLinha.Professor).trim() : '',
    };

    const alunos = linhasValidas.map((row, index) => ({
      id: extrairCampo(row, MAPA_COLUNAS.ra) || `temp-${index + 1}-${Date.now()}`,
      ra: extrairCampo(row, MAPA_COLUNAS.ra, `S/N-${index + 1}`),
      nome: extrairCampo(row, MAPA_COLUNAS.nome, `Aluno ${index + 1}`),
      turma: extrairCampo(row, MAPA_COLUNAS.turma, 'Geral'),
      b1: extrairNumero(row.B1 ?? row.b1),
      b2: extrairNumero(row.B2 ?? row.b2),
      b3: extrairNumero(row.B3 ?? row.b3),
      b4: extrairNumero(row.B4 ?? row.b4),
      faltas: extrairNumero(row.Faltas ?? row.faltas) || 0,
    }));

    return { alunos, metadados };
  } catch (erro) {
    console.error('Erro ao ler planilha:', erro);
    alert('Não foi possível ler esta planilha. Verifique se ela não está protegida por senha ou corrompida.');
    return { alunos: [], metadados: { disciplina: '', professor: '' } };
  }
}

export function exportarPlanilhaExcel(alunos, { disciplina = '', professor = '', turma = 'TODAS' } = {}) {
  const dadosParaExportar = alunos.map((aluno) => {
    const { media, frequencia, status } = calcularSituacaoAluno(aluno);
    return {
      RA: aluno.ra,
      Nome: aluno.nome,
      Turma: aluno.turma,
      Disciplina: disciplina,
      Professor: professor,
      B1: aluno.b1,
      B2: aluno.b2,
      B3: aluno.b3,
      B4: aluno.b4,
      Faltas: aluno.faltas,
      Frequencia: frequencia,
      Media_Final: media,
      Situacao: status,
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(dadosParaExportar);

  // Largura automática das colunas para não cortar textos
  worksheet['!cols'] = [
    { wch: 14 }, // RA
    { wch: 32 }, // Nome
    { wch: 10 }, // Turma
    { wch: 18 }, // Disciplina
    { wch: 22 }, // Professor
    { wch: 8 },  // B1
    { wch: 8 },  // B2
    { wch: 8 },  // B3
    { wch: 8 },  // B4
    { wch: 9 },  // Faltas
    { wch: 12 }, // Frequencia
    { wch: 13 }, // Media_Final
    { wch: 20 }, // Situacao
  ];

  // Altura da linha de cabeçalho
  worksheet['!rows'] = [{ hpt: 26 }];

  const bordaFina = {
    top: { style: 'thin', color: { rgb: 'CBD5E1' } },
    bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } },
  };

  const range = XLSX.utils.decode_range(worksheet['!ref']);

  for (let R = range.s.r; R <= range.e.r; ++R) {
    for (let C = range.s.c; C <= range.e.c; ++C) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
      const cell = worksheet[cellAddress];
      if (!cell) continue;

      if (R === 0) {
        // Estilo do Cabeçalho (Azul escuro institucional + texto branco negrito)
        cell.s = {
          font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
          fill: { fgColor: { rgb: '0F172A' } },
          alignment: { horizontal: 'center', vertical: 'center' },
          border: bordaFina,
        };
      } else {
        // Efeito zebrado suave nas linhas
        const corFundo = R % 2 === 0 ? 'F8FAFC' : 'FFFFFF';
        const isColunaCentralizada = C !== 1; // Centraliza tudo exceto o Nome (coluna B)

        cell.s = {
          font: { name: 'Calibri', sz: 11, color: { rgb: '1E293B' }, bold: C === 11 }, // Média em negrito
          fill: { fgColor: { rgb: corFundo } },
          alignment: { horizontal: isColunaCentralizada ? 'center' : 'left', vertical: 'center' },
          border: bordaFina,
        };

        // Destaque colorido na coluna de Situação (última coluna, índice 12)
        if (C === 12) {
          const val = String(cell.v);
          if (val === 'Aprovado') {
            cell.s.fill = { fgColor: { rgb: 'DCFCE7' } };
            cell.s.font = { name: 'Calibri', sz: 11, bold: true, color: { rgb: '166534' } };
          } else if (val === 'Recuperação') {
            cell.s.fill = { fgColor: { rgb: 'FEF3C7' } };
            cell.s.font = { name: 'Calibri', sz: 11, bold: true, color: { rgb: '92400E' } };
          } else if (val.startsWith('Reprovado')) {
            cell.s.fill = { fgColor: { rgb: 'FEE2E2' } };
            cell.s.font = { name: 'Calibri', sz: 11, bold: true, color: { rgb: '991B1B' } };
          }
        }
      }
    }
  }

  const partesNome = [
    disciplina ? disciplina.trim().replace(/\s+/g, '_') : 'Diario',
    turma !== 'TODAS' ? turma.trim().replace(/\s+/g, '_') : '',
    professor ? `Prof_${professor.trim().split(' ')[0]}` : '',
  ].filter(Boolean);

  const nomeArquivo = `${partesNome.join('_')}.xlsx`;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Diario_Notas');
  XLSX.writeFile(workbook, nomeArquivo);
}

export function gerarPlanilhaModelo() {
  const modelo = [
    { RA: '11029384', Nome: 'Gabriel Almeida Silva', Turma: '1º A', B1: '', B2: '', B3: '', B4: '', Faltas: 0 },
    { RA: '11029385', Nome: 'Julia Ferreira Costa', Turma: '1º A', B1: '', B2: '', B3: '', B4: '', Faltas: 0 },
    { RA: '11029390', Nome: 'Lucas Mendes Oliveira', Turma: '2º B', B1: '', B2: '', B3: '', B4: '', Faltas: 0 },
  ];
  const ws = XLSX.utils.json_to_sheet(modelo);
  ws['!cols'] = [{ wch: 14 }, { wch: 30 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 9 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Base_Alunos');
  XLSX.writeFile(wb, 'modelo_base_alunos.xlsx');
}

export function sincronizarListaAlunos(alunosAtuais, arrayBufferNovaLista) {
  const { alunos: listaSecretaria } = lerPlanilhaExcel(arrayBufferNovaLista);
  if (listaSecretaria.length === 0) {
    return { alunosAtualizados: alunosAtuais, novosAdicionados: 0 };
  }

  const mapaExistentes = new Map(alunosAtuais.map((a) => [String(a.ra).trim(), a]));
  let novosAdicionados = 0;

  const alunosAtualizados = listaSecretaria.map((alunoSec) => {
    const raLimpo = String(alunoSec.ra).trim();
    if (mapaExistentes.has(raLimpo)) {
      const existente = mapaExistentes.get(raLimpo);
      return {
        ...existente,
        nome: alunoSec.nome,
        turma: alunoSec.turma,
      };
    } else {
      novosAdicionados++;
      return alunoSec;
    }
  });

  return { alunosAtualizados, novosAdicionados };
}