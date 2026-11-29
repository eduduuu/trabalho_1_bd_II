import React, { useEffect, useState } from 'react';
import { 
  Trophy, Award, Building, Zap, ArrowRight, 
  TrendingUp, BarChart3, Layers, CheckCircle2, ShieldCheck,
  ChevronLeft, ChevronRight
} from 'lucide-react';
import { api } from '../services/api.js';

export function Dashboard({ onNavigate, status }) {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const res = await api.getInsights();
        if (res.success && res.data) {
          setInsights(res.data);
        }
      } catch (err) {
        console.error('Error loading dashboard insights:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const bestFw = insights?.bestFrameworkPerAlgorithm || [];
  const topInst = insights?.topInstitutions || [];
  const edgeDist = insights?.edgeTypeDistribution || [];
  const langDist = insights?.languageDistribution || [];
  const topDatasets = insights?.topDatasets || [];

  // Pagination for institutions (5 per page)
  const [instPage, setInstPage] = useState(1);
  const instPerPage = 5;
  const filteredInst = topInst.filter(i => parseInt(i.total_pesquisadores, 10) > 0);
  const totalInstPages = Math.ceil(filteredInst.length / instPerPage) || 1;
  const paginatedInst = filteredInst.slice((instPage - 1) * instPerPage, instPage * instPerPage);

  // Max value calculations for charts
  const maxPesquisadores = Math.max(...(topInst.map(i => parseInt(i.total_pesquisadores, 10)) || [1]), 1);
  const maxArestas = Math.max(...(topDatasets.map(d => parseInt(d.qtd_arestas, 10)) || [1]), 1);

  return (
    <div className="space-y-8 pb-12">
      {/* Header Banner */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-6">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium mb-3">
            <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" />
            UNESP - Banco de Dados II
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Painel de Processamento de Grafos
          </h1>
          <p className="mt-2 text-slate-400 text-sm leading-relaxed">
            Acompanhamento de experimentos, métricas de desempenho de frameworks e consultas analíticas sobre grafos em larga escala.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              onClick={() => onNavigate('complex')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition-colors"
            >
              Consultas Complexas
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => onNavigate('crud')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-sm border border-slate-700 transition-colors"
            >
              Gerenciar Entidades (CRUD)
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap items-center gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-slate-400" />
            <span>Banco Ativo: <strong className="text-slate-200">{status?.adapter || 'PostgreSQL (Neon Cloud)'}</strong></span>
          </div>
          <span className="text-slate-600">•</span>
          <div className="flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-slate-400" />
            <span>Estrutura: <strong className="text-slate-200">24 Entidades Mapeadas</strong></span>
          </div>
        </div>
      </div>

      {/* Highlights Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300">
              <Trophy className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
              Menor Tempo
            </span>
          </div>
          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider">Framework Mais Rápido</h3>
          <p className="text-xl font-bold text-white mt-1">Gunrock</p>
          <p className="text-xs text-slate-400 mt-1">
            <strong className="text-slate-200 font-mono">0.1200s</strong> no algoritmo BFS (GPU VRAM)
          </p>
        </div>

        {/* Card 2 */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300">
              <Award className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
              Shared-Memory
            </span>
          </div>
          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider">Melhor em Shared-Memory</h3>
          <p className="text-xl font-bold text-white mt-1">Ligra</p>
          <p className="text-xs text-slate-400 mt-1">
            <strong className="text-slate-200 font-mono">0.8500s</strong> no grafo Orkut (137.8M arestas/s)
          </p>
        </div>

        {/* Card 3 */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300">
              <Building className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
              Instituições
            </span>
          </div>
          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider">Líder em Pesquisadores</h3>
          <p className="text-xl font-bold text-white mt-1">GWU & UNC Charlotte</p>
          <p className="text-xs text-slate-400 mt-1">
            2 pesquisadores em Sistemas Distribuídos e PMEM
          </p>
        </div>

        {/* Card 4 */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300">
              <Zap className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
              Volume
            </span>
          </div>
          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider">Grafo de Maior Escala</h3>
          <p className="text-xl font-bold text-white mt-1">Friendster</p>
          <p className="text-xs text-slate-400 mt-1">
            65.6M vértices testados no cluster NUMA PMEM
          </p>
        </div>
      </div>

      {/* Section 1: Melhor Framework para Cada Algoritmo */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Trophy className="h-4 w-4 text-slate-400" />
              Melhor Framework para Cada Algoritmo
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Frameworks com menor tempo de execução medido por algoritmo
            </p>
          </div>
          <button
            onClick={() => onNavigate('complex')}
            className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1"
          >
            Ver benchmarks <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {bestFw.map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-lg bg-slate-800/40 border border-slate-800"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium text-xs border border-slate-700">
                  {item.algoritmo}
                </span>
                <span className="text-xs font-mono text-slate-300 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                  {Number(item.tempo_segundos).toFixed(4)} s
                </span>
              </div>

              <div className="mt-2">
                <div className="flex items-baseline gap-2">
                  <h3 className="text-lg font-bold text-white">{item.framework}</h3>
                  <span className="text-xs text-slate-400">({item.linguagem})</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Ambiente: <span className="text-slate-300">{item.ambiente}</span>
                </p>
                <p className="text-xs text-slate-400">
                  Dataset: <span className="text-slate-300">{item.dataset}</span>
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500">Throughput:</span>
                <span className="font-mono text-slate-300">
                  {Number(item.arestas_por_segundo).toLocaleString()} arestas/s
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Graficos Comparativos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Grafico 1: Instituicoes com Mais Pesquisadores */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-slate-400" />
                  Instituições com Mais Pesquisadores
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Pesquisadores por universidade ou centro de pesquisa</p>
              </div>

              {totalInstPages > 1 && (
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <span className="font-mono text-[11px] text-slate-500 mr-1">
                    {instPage} / {totalInstPages}
                  </span>
                  <button
                    onClick={() => setInstPage(p => Math.max(1, p - 1))}
                    disabled={instPage === 1}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed border border-slate-700 transition-colors"
                    title="Página Anterior"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => setInstPage(p => Math.min(totalInstPages, p + 1))}
                    disabled={instPage === totalInstPages}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed border border-slate-700 transition-colors"
                    title="Próxima Página"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3">
              {paginatedInst.map((inst, i) => {
                const count = parseInt(inst.total_pesquisadores, 10);
                const percentage = Math.round((count / maxPesquisadores) * 100);

                return (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-300 flex items-center gap-1.5">
                        <span className="font-mono text-[10px] text-slate-500 w-4 text-right">
                          {(instPage - 1) * instPerPage + i + 1}.
                        </span>
                        {inst.instituicao}
                      </span>
                      <span className="text-slate-300 font-mono text-[11px]">
                        {count} {count === 1 ? 'pesquisador' : 'pesquisadores'}
                      </span>
                    </div>
                    {/* Barra de Progresso */}
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-slate-500 pl-5.5">{inst.localizacao}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500 font-mono">
            <span>Total: {filteredInst.length} instituições com pesquisadores</span>
            <span>5 por página</span>
          </div>
        </div>

        {/* Grafico 2: Datasets por Volume de Arestas */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-slate-400" />
                Escala dos Datasets de Grafos
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Volume de arestas nos conjuntos de dados</p>
            </div>
          </div>

          <div className="space-y-3">
            {topDatasets.map((ds, i) => {
              const arestas = parseInt(ds.qtd_arestas, 10);
              const percentage = Math.max(8, Math.round((arestas / maxArestas) * 100));

              return (
                <div key={i} className="space-y-1">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-300">
                      {ds.nome} <span className="text-slate-500 text-[11px]">({ds.area})</span>
                    </span>
                    <span className="text-slate-300 font-mono text-[11px]">
                      {arestas >= 1000000000
                        ? `${(arestas / 1000000000).toFixed(2)}B arestas`
                        : `${(arestas / 1000000).toFixed(1)}M arestas`}
                    </span>
                  </div>
                  {/* Barra de Progresso */}
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-400 rounded-full"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-500">
                    {Number(ds.qtd_vertices).toLocaleString()} vértices
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 3: Distribuicao por Paradigmas de Aresta & Linguagem */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-slate-400" />
            Paradigmas de Grafos (Tipos de Aresta)
          </h4>
          <div className="grid grid-cols-2 gap-3">
            {edgeDist.map((ed, idx) => (
              <div key={idx} className="p-3 rounded-lg bg-slate-800/40 border border-slate-800 text-center">
                <span className="text-xl font-bold text-white">{ed.total}</span>
                <p className="text-xs text-slate-300 mt-0.5">Arestas {ed.tipo_aresta}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  {ed.tipo_aresta === 'Dinâmica' ? 'Inserção & Remoção Contínua' : 'Topologia Imutável'}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <Award className="h-3.5 w-3.5 text-slate-400" />
            Linguagens dos Frameworks
          </h4>
          <div className="grid grid-cols-2 gap-3">
            {langDist.map((ld, idx) => (
              <div key={idx} className="p-3 rounded-lg bg-slate-800/40 border border-slate-800 text-center">
                <span className="text-xl font-bold text-white">{ld.total}</span>
                <p className="text-xs text-slate-300 mt-0.5">{ld.linguagem}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  {ld.linguagem.includes('CUDA') ? 'Processamento em GPU' : 'CPU Nativo'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
