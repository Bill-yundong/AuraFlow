import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  RadialLinearScale
} from 'chart.js';
import { Line, Doughnut, Radar } from 'react-chartjs-2';
import type { CognitionHeatPoint, CognitionHeatmap, Hotspot } from '../../stores/database/types';
import type { KnowledgeInternalizationPrediction, MasteryLevel, OverRecoveryPhase } from '../../engines/overRecovery/types';
import './CognitionHeatmap.css';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  RadialLinearScale
);

interface CognitionHeatmapProps {
  heatPoints?: CognitionHeatPoint[];
  predictions?: KnowledgeInternalizationPrediction[];
  bookTitle?: string;
  currentPage?: number;
  totalPages?: number;
}

const MASTERY_COLORS: Record<MasteryLevel, string> = {
  novice: '#ef4444',
  familiar: '#f97316',
  competent: '#eab308',
  proficient: '#22c55e',
  expert: '#3b82f6',
  master: '#8b5cf6'
};

const MASTERY_LABELS: Record<MasteryLevel, string> = {
  novice: '新手',
  familiar: '熟悉',
  competent: '熟练',
  proficient: '精通',
  expert: '专家',
  master: '大师'
};

const PHASE_LABELS: Record<OverRecoveryPhase, string> = {
  training: '训练中',
  fatigue: '疲劳期',
  recovery: '恢复期',
  over_recovery: '超量恢复',
  decline: '下降期',
  stable: '稳定'
};

const formatTime = (ms: number): string => {
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  
  if (hours > 0) {
    return `${hours}小时${minutes % 60}分钟`;
  }
  return `${minutes}分钟`;
};

const formatDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - timestamp;
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(hours / 24);
  
  if (days > 7) {
    return date.toLocaleDateString('zh-CN');
  } else if (days > 0) {
    return `${days}天前`;
  } else if (hours > 0) {
    return `${hours}小时前`;
  }
  return '刚刚';
};

export const CognitionHeatmapComponent: React.FC<CognitionHeatmapProps> = ({
  heatPoints = [],
  predictions = [],
  bookTitle = '未知书籍',
  currentPage = 1,
  totalPages = 1
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'retention' | 'heatmap' | 'schedule'>('overview');
  const [selectedPoint, setSelectedPoint] = useState<KnowledgeInternalizationPrediction | null>(null);

  const intensityData = React.useMemo(() => {
    const distribution = { low: 0, medium: 0, high: 0, veryHigh: 0 };
    
    heatPoints.forEach((point) => {
      if (point.intensity < 25) distribution.low++;
      else if (point.intensity < 50) distribution.medium++;
      else if (point.intensity < 75) distribution.high++;
      else distribution.veryHigh++;
    });

    return distribution;
  }, [heatPoints]);

  const masteryDistribution = React.useMemo(() => {
    const distribution: Record<string, number> = {
      novice: 0,
      familiar: 0,
      competent: 0,
      proficient: 0,
      expert: 0,
      master: 0
    };

    predictions.forEach((p) => {
      distribution[p.predictedMasteryAtNextReview]++;
    });

    return distribution;
  }, [predictions]);

  const phaseDistribution = React.useMemo(() => {
    const distribution: Record<string, number> = {
      training: 0,
      fatigue: 0,
      recovery: 0,
      over_recovery: 0,
      decline: 0,
      stable: 0
    };

    predictions.forEach((p) => {
      distribution[p.currentPhase]++;
    });

    return distribution;
  }, [predictions]);

  const urgentReviews = React.useMemo(() => {
    const now = Date.now();
    return predictions
      .filter((p) => {
        const timeUntilReview = p.nextOptimalReviewTime - now;
        return timeUntilReview < 24 * 60 * 60 * 1000 && timeUntilReview > 0;
      })
      .sort((a, b) => a.nextOptimalReviewTime - b.nextOptimalReviewTime);
  }, [predictions]);

  const overviewChartData = React.useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, i) => i);
    const heatPointsByHour = new Array(24).fill(0);
    const eventCounts = new Array(24).fill(0);

    heatPoints.forEach((point) => {
      const hour = new Date(point.timestamp).getHours();
      heatPointsByHour[hour] += point.intensity;
      eventCounts[hour]++;
    });

    return {
      labels: hours.map((h) => `${h}:00`),
      datasets: [
        {
          label: '认知活跃度',
          data: heatPointsByHour.map((v, i) => (eventCounts[i] > 0 ? v / eventCounts[i] : 0)),
          borderColor: '#6366f1',
          backgroundColor: 'rgba(99, 102, 241, 0.1)',
          tension: 0.4,
          fill: true
        }
      ]
    };
  }, [heatPoints]);

  const masteryChartData = React.useMemo(() => {
    return {
      labels: Object.values(masteryDistribution).map((_, i) => 
        MASTERY_LABELS[Object.keys(masteryDistribution)[i] as MasteryLevel]
      ),
      datasets: [
        {
          label: '知识点数量',
          data: Object.values(masteryDistribution),
          backgroundColor: Object.keys(masteryDistribution).map(
            (key) => MASTERY_COLORS[key as MasteryLevel]
          ),
          borderWidth: 2,
          borderColor: '#ffffff'
        }
      ]
    };
  }, [masteryDistribution]);

  const phaseChartData = React.useMemo(() => {
    return {
      labels: Object.keys(phaseDistribution).map(
        (key) => PHASE_LABELS[key as OverRecoveryPhase]
      ),
      datasets: [
        {
          label: '状态分布',
          data: Object.values(phaseDistribution),
          backgroundColor: [
            '#3b82f6',
            '#ef4444',
            '#f59e0b',
            '#22c55e',
            '#6b7280',
            '#8b5cf6'
          ]
        }
      ]
    };
  }, [phaseDistribution]);

  const stats = React.useMemo(() => {
    const totalPoints = predictions.length;
    const avgRetention = totalPoints > 0
      ? Math.round(predictions.reduce((sum, p) => sum + p.currentRetention, 0) / totalPoints)
      : 0;
    
    const inOverRecovery = predictions.filter(
      (p) => p.currentPhase === 'over_recovery' || p.currentPhase === 'recovery'
    ).length;

    const urgentCount = urgentReviews.length;

    return {
      totalPoints,
      avgRetention,
      inOverRecovery,
      urgentCount
    };
  }, [predictions, urgentReviews]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.9)',
        padding: 12,
        titleColor: '#ffffff',
        bodyColor: '#9ca3af',
        borderColor: '#374151',
        borderWidth: 1,
        cornerRadius: 8
      }
    },
    scales: {
      x: {
        grid: {
          color: 'rgba(229, 231, 235, 0.5)'
        },
        ticks: {
          color: '#6b7280'
        }
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(229, 231, 235, 0.5)'
        },
        ticks: {
          color: '#6b7280'
        }
      }
    }
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          padding: 16,
          usePointStyle: true,
          pointStyle: 'circle'
        }
      }
    }
  };

  return (
    <motion.div
      className="cognition-heatmap"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="heatmap-header">
        <h2 className="heatmap-title">认知热力看板</h2>
        <div className="heatmap-subtitle">
          {bookTitle} · 第 {currentPage}/{totalPages} 页
        </div>
      </div>

      <div className="stats-grid">
        <motion.div
          className="stat-card"
          whileHover={{ scale: 1.02 }}
          transition={{ type: 'spring', stiffness: 300 }}
        >
          <div className="stat-icon" style={{ background: 'rgba(99, 102, 241, 0.1)' }}>
            📚
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.totalPoints}</div>
            <div className="stat-label">知识点总数</div>
          </div>
        </motion.div>

        <motion.div
          className="stat-card"
          whileHover={{ scale: 1.02 }}
          transition={{ type: 'spring', stiffness: 300 }}
        >
          <div className="stat-icon" style={{ background: 'rgba(34, 197, 94, 0.1)' }}>
            📈
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.avgRetention}%</div>
            <div className="stat-label">平均保留率</div>
          </div>
        </motion.div>

        <motion.div
          className="stat-card"
          whileHover={{ scale: 1.02 }}
          transition={{ type: 'spring', stiffness: 300 }}
        >
          <div className="stat-icon" style={{ background: 'rgba(245, 158, 11, 0.1)' }}>
            🔄
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.inOverRecovery}</div>
            <div className="stat-label">超量恢复中</div>
          </div>
        </motion.div>

        <motion.div
          className="stat-card urgent"
          whileHover={{ scale: 1.02 }}
          transition={{ type: 'spring', stiffness: 300 }}
        >
          <div className="stat-icon" style={{ background: 'rgba(239, 68, 68, 0.1)' }}>
            ⏰
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.urgentCount}</div>
            <div className="stat-label">待复习提醒</div>
          </div>
        </motion.div>
      </div>

      <div className="tab-navigation">
        {[
          { id: 'overview', label: '概览', icon: '📊' },
          { id: 'retention', label: '保留曲线', icon: '📉' },
          { id: 'heatmap', label: '热力分布', icon: '🔥' },
          { id: 'schedule', label: '复习计划', icon: '📅' }
        ].map((tab) => (
          <button
            key={tab.id}
            className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="tab-content">
        {activeTab === 'overview' && (
          <motion.div
            className="overview-panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            <div className="chart-row">
              <div className="chart-card large">
                <h3 className="chart-title">24小时认知活动趋势</h3>
                <div className="chart-container">
                  <Line data={overviewChartData} options={chartOptions} />
                </div>
              </div>
            </div>

            <div className="chart-row">
              <div className="chart-card">
                <h3 className="chart-title">掌握程度分布</h3>
                <div className="chart-container doughnut">
                  <Doughnut data={masteryChartData} options={doughnutOptions} />
                </div>
              </div>

              <div className="chart-card">
                <h3 className="chart-title">超量恢复状态</h3>
                <div className="chart-container doughnut">
                  <Doughnut data={phaseChartData} options={doughnutOptions} />
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'retention' && (
          <motion.div
            className="retention-panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            <div className="predictions-list">
              <h3 className="section-title">知识点保留状态</h3>
              
              {predictions.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📖</div>
                  <p>暂无知识点数据</p>
                  <p className="empty-hint">开始阅读并添加高亮以收集认知数据</p>
                </div>
              ) : (
                <div className="predictions-grid">
                  {predictions.map((prediction, index) => (
                    <motion.div
                      key={prediction.pointId}
                      className="prediction-card"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      onClick={() => setSelectedPoint(
                        selectedPoint?.pointId === prediction.pointId ? null : prediction
                      )}
                    >
                      <div className="prediction-header">
                        <div
                          className="mastery-badge"
                          style={{
                            backgroundColor: `${MASTERY_COLORS[prediction.predictedMasteryAtNextReview]}20`,
                            color: MASTERY_COLORS[prediction.predictedMasteryAtNextReview]
                          }}
                        >
                          {MASTERY_LABELS[prediction.predictedMasteryAtNextReview]}
                        </div>
                        <div
                          className="phase-badge"
                          style={{
                            backgroundColor: prediction.currentPhase === 'over_recovery' 
                              ? 'rgba(34, 197, 94, 0.1)'
                              : 'rgba(107, 114, 128, 0.1)',
                            color: prediction.currentPhase === 'over_recovery' 
                              ? '#22c55e' 
                              : '#6b7280'
                          }}
                        >
                          {PHASE_LABELS[prediction.currentPhase]}
                        </div>
                      </div>

                      <div className="retention-bar">
                        <div
                          className="retention-fill"
                          style={{
                            width: `${prediction.currentRetention}%`,
                            backgroundColor: prediction.currentRetention >= 70
                              ? '#22c55e'
                              : prediction.currentRetention >= 40
                                ? '#f59e0b'
                                : '#ef4444'
                          }}
                        />
                        <span className="retention-value">
                          {Math.round(prediction.currentRetention)}%
                        </span>
                      </div>

                      <div className="prediction-footer">
                        <div className="review-info">
                          <span className="review-label">最佳复习时间：</span>
                          <span className="review-time">
                            {formatDate(prediction.nextOptimalReviewTime)}
                          </span>
                        </div>
                        <div className="intensity-badge">
                          {prediction.recommendedReviewIntensity === 'light' ? '轻度' :
                           prediction.recommendedReviewIntensity === 'medium' ? '中度' : '深度'}
                        </div>
                      </div>

                      {selectedPoint?.pointId === prediction.pointId && (
                        <motion.div
                          className="prediction-details"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="detail-grid">
                            <div className="detail-item">
                              <span className="detail-label">预计提升</span>
                              <span className="detail-value">
                                +{Math.round(prediction.predictedRetentionGain)}%
                              </span>
                            </div>
                            <div className="detail-item">
                              <span className="detail-label">推荐时长</span>
                              <span className="detail-value">
                                {formatTime(prediction.recommendedReviewDuration)}
                              </span>
                            </div>
                            <div className="detail-item">
                              <span className="detail-label">错过影响</span>
                              <span className="detail-value impact">
                                {prediction.ifMissed.predictedImpact === 'minor' ? '轻微' :
                                 prediction.ifMissed.predictedImpact === 'moderate' ? '中等' :
                                 prediction.ifMissed.predictedImpact === 'significant' ? '显著' : '严重'}
                              </span>
                            </div>
                            <div className="detail-item">
                              <span className="detail-label">保留率预测</span>
                              <span className="detail-value">
                                {Math.round(prediction.ifMissed.predictedRetention)}%
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'heatmap' && (
          <motion.div
            className="heatmap-panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            <div className="intensity-legend">
              <h3 className="section-title">认知热力分布</h3>
              <div className="legend-bar">
                <div className="legend-label">低</div>
                <div className="legend-gradient" />
                <div className="legend-label">高</div>
              </div>
            </div>

            <div className="heatmap-canvas-container">
              {heatPoints.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">🔥</div>
                  <p>暂无热力数据</p>
                  <p className="empty-hint">开始阅读以生成认知热力图</p>
                </div>
              ) : (
                <div className="heatmap-grid">
                  {Array.from({ length: Math.ceil(heatPoints.length / 10) || 1 }).map((_, rowIndex) => (
                    <div key={rowIndex} className="heatmap-row">
                      {Array.from({ length: 10 }).map((_, colIndex) => {
                        const pointIndex = rowIndex * 10 + colIndex;
                        const point = heatPoints[pointIndex];
                        
                        return (
                          <div
                            key={colIndex}
                            className="heatmap-cell"
                            style={{
                              backgroundColor: point
                                ? `rgba(239, 68, 68, ${point.intensity / 100})`
                                : 'rgba(229, 231, 235, 0.3)',
                              boxShadow: point && point.intensity > 50
                                ? `0 0 ${point.intensity / 10}px rgba(239, 68, 68, ${point.intensity / 200})`
                                : 'none'
                            }}
                            title={point ? `强度: ${Math.round(point.intensity)}%\n类型: ${point.eventType}` : undefined}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="intensity-stats">
              <h4 className="stats-subtitle">热力强度分布</h4>
              <div className="intensity-bars">
                {[
                  { label: '低强度', value: intensityData.low, color: '#9ca3af' },
                  { label: '中等', value: intensityData.medium, color: '#f59e0b' },
                  { label: '高强度', value: intensityData.high, color: '#ef4444' },
                  { label: '极高', value: intensityData.veryHigh, color: '#7c2d12' }
                ].map((item, index) => (
                  <div key={index} className="intensity-bar-item">
                    <span className="intensity-label">{item.label}</span>
                    <div className="intensity-bar-wrapper">
                      <div
                        className="intensity-bar-fill"
                        style={{
                          width: `${(item.value / Math.max(1, heatPoints.length)) * 100}%`,
                          backgroundColor: item.color
                        }}
                      />
                    </div>
                    <span className="intensity-count">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'schedule' && (
          <motion.div
            className="schedule-panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            <div className="urgent-section">
              <h3 className="section-title">
                紧急复习提醒
                {urgentReviews.length > 0 && (
                  <span className="urgent-badge">{urgentReviews.length}</span>
                )}
              </h3>

              {urgentReviews.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">✅</div>
                  <p>暂无紧急复习任务</p>
                  <p className="empty-hint">继续保持良好的复习习惯！</p>
                </div>
              ) : (
                <div className="urgent-list">
                  {urgentReviews.map((prediction, index) => {
                    const timeUntil = prediction.nextOptimalReviewTime - Date.now();
                    const hoursUntil = Math.max(0, Math.floor(timeUntil / 3600000));
                    const minutesUntil = Math.max(0, Math.floor((timeUntil % 3600000) / 60000));
                    
                    const isUrgent = hoursUntil < 6;

                    return (
                      <motion.div
                        key={prediction.pointId}
                        className={`urgent-item ${isUrgent ? 'urgent' : ''}`}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <div className="urgent-time">
                          <div className="time-value">
                            {hoursUntil > 0 ? `${hoursUntil}h` : ''}
                            {minutesUntil > 0 ? ` ${minutesUntil}m` : ''}
                            {hoursUntil === 0 && minutesUntil === 0 && ' 现在'}
                          </div>
                          <div className="time-label">剩余时间</div>
                        </div>

                        <div className="urgent-content">
                          <div className="urgent-meta">
                            <div
                              className="mastery-mini-badge"
                              style={{
                                backgroundColor: `${MASTERY_COLORS[prediction.predictedMasteryAtNextReview]}20`,
                                color: MASTERY_COLORS[prediction.predictedMasteryAtNextReview]
                              }}
                            >
                              {MASTERY_LABELS[prediction.predictedMasteryAtNextReview]}
                            </div>
                            <span className="urgent-intensity">
                              {prediction.recommendedReviewIntensity === 'light' ? '轻度' :
                               prediction.recommendedReviewIntensity === 'medium' ? '中度' : '深度'}复习
                            </span>
                          </div>
                          <div className="urgent-details">
                            <span>当前保留率: {Math.round(prediction.currentRetention)}%</span>
                            <span>预计提升: +{Math.round(prediction.predictedRetentionGain)}%</span>
                          </div>
                        </div>

                        <button className="review-button">
                          开始复习
                        </button>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="upcoming-section">
              <h3 className="section-title">即将到来的复习计划</h3>
              <div className="upcoming-calendar">
                {Array.from({ length: 7 }).map((_, dayOffset) => {
                  const date = new Date();
                  date.setDate(date.getDate() + dayOffset);
                  
                  const dayPredictions = predictions.filter((p) => {
                    const reviewDate = new Date(p.nextOptimalReviewTime);
                    return (
                      reviewDate.getDate() === date.getDate() &&
                      reviewDate.getMonth() === date.getMonth() &&
                      reviewDate.getFullYear() === date.getFullYear()
                    );
                  });

                  const isToday = dayOffset === 0;
                  const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

                  return (
                    <motion.div
                      key={dayOffset}
                      className={`calendar-day ${isToday ? 'today' : ''}`}
                      whileHover={{ scale: 1.05 }}
                    >
                      <div className="calendar-header">
                        <div className="calendar-day-name">
                          {dayNames[date.getDay()]}
                        </div>
                        <div className="calendar-date">
                          {date.getDate()}
                        </div>
                      </div>
                      
                      {dayPredictions.length > 0 ? (
                        <div className="calendar-indicators">
                          {dayPredictions.slice(0, 3).map((p, i) => (
                            <div
                              key={i}
                              className="calendar-dot"
                              style={{
                                backgroundColor: MASTERY_COLORS[p.predictedMasteryAtNextReview]
                              }}
                              title={`${MASTERY_LABELS[p.predictedMasteryAtNextReview]} - ${Math.round(p.currentRetention)}%`}
                            />
                          ))}
                          {dayPredictions.length > 3 && (
                            <span className="calendar-more">
                              +{dayPredictions.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="calendar-empty" />
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

export default CognitionHeatmapComponent;
