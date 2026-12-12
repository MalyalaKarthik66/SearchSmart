import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Database,
  Flame,
  Play,
  RotateCcw,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { formatBytes, formatNanos } from '../services/api';
import type {
  FullBenchmarkReport,
  MetricsSnapshot,
  UserProfileSummary,
} from '../types/search';

interface MetricsDashboardProps {
  snapshot: MetricsSnapshot | null;
  benchmarkReport: FullBenchmarkReport | null;
  benchmarkRunning: boolean;
  userProfile: UserProfileSummary | null;
  rawKeystrokes: number;
  debouncedRequests: number;
  onResetMetrics: () => void;
  onRunBenchmark: () => void;
}

export const MetricsDashboard: React.FC<MetricsDashboardProps> = ({
  snapshot,
  benchmarkReport,
  benchmarkRunning,
  userProfile,
  rawKeystrokes,
  debouncedRequests,
  onResetMetrics,
  onRunBenchmark,
}) => {
  const [activeTab, setActiveTab] = useState<'LIVE' | 'BENCHMARK'>('LIVE');

  const linear = snapshot?.linear;
  const smart = snapshot?.smart;
  const catalog = snapshot?.catalog;

  const maxAvgLatency = Math.max(
    linear?.averageLatencyNanos ?? 1,
    smart?.averageLatencyNanos ?? 1,
    1,
  );
  const maxWork = Math.max(
    linear?.averageTermsScanned ?? 1,
    smart?.averageTrieNodesVisited ?? 1,
    1,
  );

  return (
    <aside className="metrics-dashboard" aria-label="Live Metrics Dashboard">
      <div className="dashboard-header">
        <div className="dashboard-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'LIVE'}
            className={`dash-tab ${activeTab === 'LIVE' ? 'active' : ''}`}
            onClick={() => setActiveTab('LIVE')}
          >
            <Activity size={14} /> Live Metrics
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'BENCHMARK'}
            className={`dash-tab ${activeTab === 'BENCHMARK' ? 'active' : ''}`}
            onClick={() => setActiveTab('BENCHMARK')}
          >
            <BarChart3 size={14} /> Benchmarks & Relevance
          </button>
        </div>
        <button
          type="button"
          className="mini-action-btn"
          onClick={onResetMetrics}
          title="Reset live request counters"
        >
          <RotateCcw size={13} /> Reset
        </button>
      </div>

      {activeTab === 'LIVE' ? (
        <div className="dashboard-body">
          {/* Startup / Index Build Card (Strictly Separated from Per-Query Latency) */}
          <div className="dash-card">
            <div className="dash-card-title">
              <Database size={14} /> Startup Index (Built Once · Synthetic Data)
            </div>
            <div className="stat-grid-2">
              <div className="stat-box">
                <span className="stat-label">Unique Terms</span>
                <span className="stat-value" data-testid="unique-term-count">
                  {catalog ? catalog.uniqueTermCount.toLocaleString() : '—'}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Products</span>
                <span className="stat-value">
                  {catalog ? catalog.productCount.toLocaleString() : '—'}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Trie Build Time</span>
                <span className="stat-value">
                  {catalog ? formatNanos(catalog.trieBuildTimeNanos) : '—'}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Est. Memory</span>
                <span className="stat-value">
                  {catalog ? formatBytes(catalog.estimatedMemoryBytes) : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Per-Engine Latency & Work Comparison */}
          <div className="dash-card">
            <div className="dash-card-title">Per-Engine Live Performance</div>
            <table className="metric-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>Naive Linear</th>
                  <th>Optimised Smart</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Requests</td>
                  <td data-testid="linear-req-count">{linear?.totalRequests ?? 0}</td>
                  <td data-testid="smart-req-count">{smart?.totalRequests ?? 0}</td>
                </tr>
                <tr>
                  <td>Avg Latency</td>
                  <td>{formatNanos(linear?.averageLatencyNanos ?? 0)}</td>
                  <td>{formatNanos(smart?.averageLatencyNanos ?? 0)}</td>
                </tr>
                <tr>
                  <td>Median / P95</td>
                  <td>
                    {formatNanos(linear?.medianLatencyNanos ?? 0)} /{' '}
                    {formatNanos(linear?.p95LatencyNanos ?? 0)}
                  </td>
                  <td>
                    {formatNanos(smart?.medianLatencyNanos ?? 0)} /{' '}
                    {formatNanos(smart?.p95LatencyNanos ?? 0)}
                  </td>
                </tr>
                <tr>
                  <td>Retrieval Avg</td>
                  <td>{formatNanos(linear?.averageRetrievalNanos ?? 0)}</td>
                  <td>{formatNanos(smart?.averageRetrievalNanos ?? 0)}</td>
                </tr>
                <tr>
                  <td>Throughput</td>
                  <td>{(linear?.throughputRequestsPerSecond ?? 0).toFixed(1)} req/s</td>
                  <td>{(smart?.throughputRequestsPerSecond ?? 0).toFixed(1)} req/s</td>
                </tr>
                <tr>
                  <td>Avg Work</td>
                  <td>{Math.round(linear?.averageTermsScanned ?? 0).toLocaleString()} scanned</td>
                  <td>{Math.round(smart?.averageTrieNodesVisited ?? 0).toLocaleString()} nodes</td>
                </tr>
              </tbody>
            </table>

            {/* Visual comparative bar chart */}
            <div className="bar-compare">
              <div className="bar-row">
                <span className="bar-lbl">Linear Avg</span>
                <div className="bar-track">
                  <div
                    className="bar-fill bar-linear"
                    style={{
                      width: `${Math.min(100, ((linear?.averageLatencyNanos ?? 0) / maxAvgLatency) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div className="bar-row">
                <span className="bar-lbl">Smart Avg</span>
                <div className="bar-track">
                  <div
                    className="bar-fill bar-smart"
                    style={{
                      width: `${Math.min(100, ((smart?.averageLatencyNanos ?? 0) / maxAvgLatency) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div className="bar-row">
                <span className="bar-lbl">Work (Linear)</span>
                <div className="bar-track">
                  <div
                    className="bar-fill bar-linear"
                    style={{
                      width: `${Math.min(100, ((linear?.averageTermsScanned ?? 0) / maxWork) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div className="bar-row">
                <span className="bar-lbl">Work (Trie)</span>
                <div className="bar-track">
                  <div
                    className="bar-fill bar-smart"
                    style={{
                      width: `${Math.min(100, ((smart?.averageTrieNodesVisited ?? 0) / maxWork) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
            <p className="honesty-note">
              Note: Smart cache misses include ranking, graph, and profile lookups; compare
              retrieval-only and cache-hit latencies separately.
            </p>
          </div>

          {/* Cache & UI Debounce Optimization */}
          <div className="dash-card">
            <div className="dash-card-title">LRU Cache & UI Request Volume</div>
            <div className="stat-grid-2">
              <div className="stat-box">
                <span className="stat-label">Cache Hit Rate</span>
                <span className="stat-value">
                  {((smart?.cacheHitRate ?? 0) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Hit / Miss</span>
                <span className="stat-value">
                  {smart?.cacheHits ?? 0} / {smart?.cacheMisses ?? 0}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Hit Latency Avg</span>
                <span className="stat-value">
                  {formatNanos(smart?.averageCacheHitLatencyNanos ?? 0)}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Miss Latency Avg</span>
                <span className="stat-value">
                  {formatNanos(smart?.averageCacheMissLatencyNanos ?? 0)}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Keystrokes → API</span>
                <span className="stat-value">
                  {rawKeystrokes} → {debouncedRequests}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Cache Entries</span>
                <span className="stat-value">
                  {snapshot?.cacheCurrentSize ?? 0} / {snapshot?.cacheMaxSize ?? 0}
                </span>
              </div>
            </div>
          </div>

          {/* Active User Profile Card */}
          {userProfile && (
            <div className="dash-card">
              <div className="dash-card-title">
                <UserCheck size={14} /> Active Profile: {userProfile.userId} (v
                {userProfile.profileVersion})
              </div>
              <div className="profile-tags">
                {Object.entries(userProfile.categoryPreferences).map(([cat, count]) => (
                  <span key={cat} className="pref-pill">
                    {cat}: {count}
                  </span>
                ))}
                {Object.entries(userProfile.brandPreferences).map(([brand, count]) => (
                  <span key={brand} className="pref-pill pill-brand">
                    {brand}: {count}
                  </span>
                ))}
                {Object.keys(userProfile.categoryPreferences).length === 0 && (
                  <span className="muted-sm">No preferences yet — click a result to learn!</span>
                )}
              </div>
            </div>
          )}

          {/* Trending vs Popularity (Shared SearchStats Store) */}
          <div className="dash-card">
            <div className="dash-card-title">
              <Flame size={14} /> Trending (Recent) vs <TrendingUp size={14} /> Popular (Lifetime)
            </div>
            <div className="trend-cols">
              <div>
                <div className="sub-kicker">Trending (60m window)</div>
                <ul className="mini-list">
                  {(snapshot?.topTrendingTerms ?? []).slice(0, 4).map((t) => (
                    <li key={`tr-${t}`}>{t}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="sub-kicker">All-Time Popular</div>
                <ul className="mini-list">
                  {(snapshot?.topPopularTerms ?? []).slice(0, 4).map((t) => (
                    <li key={`pop-${t}`}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="dashboard-body">
          <div className="dash-card">
            <div className="dash-card-header-row">
              <div className="dash-card-title">Fair Retrieval Scaling (JVM Warmed)</div>
              <button
                type="button"
                className="mini-action-btn primary"
                onClick={onRunBenchmark}
                disabled={benchmarkRunning}
              >
                <Play size={12} /> {benchmarkRunning ? 'Running…' : 'Run Suite'}
              </button>
            </div>
            {benchmarkReport ? (
              <>
                <div className="env-strip">
                  Java {benchmarkReport.environment.javaVersion} ·{' '}
                  {benchmarkReport.environment.availableProcessors} CPUs · Seed{' '}
                  {benchmarkReport.environment.datasetSeed}
                </div>
                <table className="metric-table compact">
                  <thead>
                    <tr>
                      <th>Unique Terms</th>
                      <th>Linear Med</th>
                      <th>Trie Med</th>
                      <th>Speedup</th>
                    </tr>
                  </thead>
                  <tbody>
                    {benchmarkReport.retrievalScaling.map((row) => (
                      <tr key={row.actualUniqueTerms}>
                        <td>{row.actualUniqueTerms.toLocaleString()}</td>
                        <td>{formatNanos(row.linearMedianNanos)}</td>
                        <td>{formatNanos(row.trieMedianNanos)}</td>
                        <td className="speedup-cell">{row.retrievalSpeedupMedian.toFixed(1)}×</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <p className="muted-sm">Click "Run Suite" to measure live scaling across 1k–50k terms.</p>
            )}
          </div>

          {benchmarkReport && (
            <>
              <div className="dash-card">
                <div className="dash-card-title">End-to-End (Cache Miss vs Hit)</div>
                <table className="metric-table compact">
                  <thead>
                    <tr>
                      <th>Scenario</th>
                      <th>Median</th>
                      <th>P95</th>
                    </tr>
                  </thead>
                  <tbody>
                    {benchmarkReport.endToEnd.map((row) => (
                      <tr key={row.scenario}>
                        <td>{row.scenario.replace(/_/g, ' ')}</td>
                        <td>{formatNanos(row.medianNanos)}</td>
                        <td>{formatNanos(row.p95Nanos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="dash-card">
                <div className="dash-card-title">
                  Relevance Evaluation ({benchmarkReport.relevance.labelledQueryCount} Labelled Queries)
                </div>
                <table className="metric-table compact">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>Linear</th>
                      <th>Smart</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Precision@5</td>
                      <td>{benchmarkReport.relevance.linearAvgPrecisionAt5.toFixed(3)}</td>
                      <td className="speedup-cell">
                        {benchmarkReport.relevance.smartAvgPrecisionAt5.toFixed(3)}
                      </td>
                    </tr>
                    <tr>
                      <td>Recall@5</td>
                      <td>{benchmarkReport.relevance.linearAvgRecallAt5.toFixed(3)}</td>
                      <td className="speedup-cell">
                        {benchmarkReport.relevance.smartAvgRecallAt5.toFixed(3)}
                      </td>
                    </tr>
                    <tr>
                      <td>MRR</td>
                      <td>{benchmarkReport.relevance.linearAvgMrr.toFixed(3)}</td>
                      <td className="speedup-cell">
                        {benchmarkReport.relevance.smartAvgMrr.toFixed(3)}
                      </td>
                    </tr>
                    <tr>
                      <td>NDCG@5</td>
                      <td>{benchmarkReport.relevance.linearAvgNdcgAt5.toFixed(3)}</td>
                      <td className="speedup-cell">
                        {benchmarkReport.relevance.smartAvgNdcgAt5.toFixed(3)}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p className="honesty-note">{benchmarkReport.relevance.methodologyNote}</p>
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  );
};
