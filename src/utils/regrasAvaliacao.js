export function calcularSituacaoAluno(
  aluno,
  config = {
    mediaMinima: 5.0,
    totalAulas: 200,
    limiteFaltasPct: 25,
    modo: 'final', // 'final' (Fechamento Anual) ou 'parcial' (Conselho 2º Bimestre)
  }
) {
  const {
    mediaMinima = 5.0,
    totalAulas = 200,
    limiteFaltasPct = 25,
    modo = 'final',
  } = config;

  // Se o colegiado já deliberou a aprovação no Conselho de Classe
  if (aluno.aprovadoConselho) {
    const notasValidasConselho = [aluno.b1, aluno.b2, aluno.b3, aluno.b4].filter(
      (n) => n !== '' && n !== null && !isNaN(n)
    );
    const mediaConselho =
      notasValidasConselho.length > 0
        ? (
            notasValidasConselho.reduce((acc, val) => acc + Number(val), 0) /
            notasValidasConselho.length
          ).toFixed(1)
        : '-';

    const faltasC = Number(aluno.faltas) || 0;
    const pctFaltasC = totalAulas > 0 ? (faltasC / totalAulas) * 100 : 0;
    const freqC = `${Math.max(0, 100 - pctFaltasC).toFixed(0)}%`;

    return {
      media: mediaConselho,
      frequencia: freqC,
      status: 'Aprovado pelo Conselho',
      badgeClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    };
  }

  const notasValidas = [aluno.b1, aluno.b2, aluno.b3, aluno.b4].filter(
    (n) => n !== '' && n !== null && !isNaN(n)
  );

  const faltas = Number(aluno.faltas) || 0;
  const percentualFaltas = totalAulas > 0 ? (faltas / totalAulas) * 100 : 0;
  const frequencia = `${Math.max(0, 100 - percentualFaltas).toFixed(0)}%`;

  // MODO PARCIAL (CONSELHO DO 2º BIMESTRE)
  if (modo === 'parcial') {
    const alertaFaltaParcial = percentualFaltas > limiteFaltasPct / 2; // > 12.5% na metade do ano

    if (notasValidas.length === 0) {
      return {
        media: '-',
        frequencia,
        status: alertaFaltaParcial ? 'Alerta de Falta' : 'Em Acompanhamento',
        badgeClass: alertaFaltaParcial
          ? 'bg-amber-100 text-amber-700 border-amber-200'
          : 'bg-slate-100 text-slate-600 border-slate-200',
      };
    }

    const soma = notasValidas.reduce((acc, val) => acc + Number(val), 0);
    const media = soma / notasValidas.length;
    const mediaFormatada = media.toFixed(1);

    if (media < mediaMinima || alertaFaltaParcial) {
      return {
        media: mediaFormatada,
        frequencia,
        status: 'Atenção / Intervenção',
        badgeClass: 'bg-amber-100 text-amber-700 border-amber-200',
      };
    }

    return {
      media: mediaFormatada,
      frequencia,
      status: 'Satisfatório',
      badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    };
  }

  // MODO FECHAMENTO FINAL (PÓS-RECUPERAÇÃO)
  const reprovadoPorFalta = percentualFaltas > limiteFaltasPct;

  if (notasValidas.length === 0) {
    return {
      media: '-',
      frequencia,
      status: reprovadoPorFalta ? 'Reprovado (Falta)' : 'Cursando',
      badgeClass: reprovadoPorFalta
        ? 'bg-rose-100 text-rose-700 border-rose-200'
        : 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }

  const soma = notasValidas.reduce((acc, val) => acc + Number(val), 0);
  const media = soma / notasValidas.length;
  const mediaFormatada = media.toFixed(1);
  const reprovadoPorNota = media < mediaMinima;

  if (reprovadoPorFalta && reprovadoPorNota) {
    return {
      media: mediaFormatada,
      frequencia,
      status: 'Reprovado (Nota e Falta)',
      badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
    };
  }

  if (reprovadoPorFalta) {
    return {
      media: mediaFormatada,
      frequencia,
      status: 'Reprovado (Falta)',
      badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
    };
  }

  if (reprovadoPorNota) {
    return {
      media: mediaFormatada,
      frequencia,
      status: 'Reprovado (Nota)',
      badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
    };
  }

  return {
    media: mediaFormatada,
    frequencia,
    status: 'Aprovado',
    badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  };
}