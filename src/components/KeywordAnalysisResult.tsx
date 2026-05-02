/**
 * Keyword Analysis Result Display Component
 * Shows analysis results and scores
 */

import React from 'react';
import { KeywordAnalysisResult, DimensionScore } from '../types/keywordAnalysis';
import styles from './KeywordAnalysisResult.module.css';

interface KeywordAnalysisResultProps {
  result: KeywordAnalysisResult;
  showBreakdown?: boolean;
  compact?: boolean;
}

/**
 * Main result display component
 */
export const KeywordAnalysisResultComponent: React.FC<KeywordAnalysisResultProps> = ({
  result,
  showBreakdown = true,
  compact = false,
}) => {
  return (
    <div
      className={`${styles.container} ${compact ? styles.compact : ''}`}
    >
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <div>
            <h3 className={styles.title}>{result.keyword}</h3>
            <div className={styles.groupTitleRow}>
              <span className={styles.groupTitleLabel}>Auto Group</span>
              <span
                className={styles.groupTitleValue}
                title={result.groupTitle.rationale}
              >
                {result.groupTitle.title}
              </span>
              <span className={styles.groupTitleConfidence}>
                {result.groupTitle.confidence}
              </span>
            </div>
          </div>
          <span className={styles.product}>{result.product}</span>
        </div>
        <div className={styles.scoreDisplay}>
          <ScoreGauge score={result.bizScore} />
          <div className={styles.scoreText}>
            <p className={styles.scoreNumber}>{result.bizScore}</p>
            <p className={styles.scoreLabel}>Key Score</p>
          </div>
        </div>
      </div>

      {/* Summary Row */}
      <div className={styles.summary}>
        <SummaryItem
          label="Match"
          value={result.productMatch}
          type="match"
        />
        <SummaryItem
          label="Fit"
          value={result.fitTag}
          type="fitTag"
        />
        <SummaryItem
          label="Action"
          value={result.lexiconRecommendation}
          type="recommendation"
        />
        <SummaryItem
          label="Relevance"
          value={`${result.relevanceScore ?? '-'} ${result.relevanceLevel || ''}`.trim()}
          type="meta"
        />
        {result.competitionLabel ? (
          <SummaryItem
            label="Competition"
            value={result.competitionLabel}
            type="meta"
          />
        ) : null}
        {result.cpcLabel ? (
          <SummaryItem
            label="CPC"
            value={result.cpcLabel}
            type="meta"
          />
        ) : null}
        <SummaryItem
          label="Market"
          value={result.marketPriority || 'Low Data'}
          type="meta"
        />
        <SummaryItem
          label="Signal"
          value={result.marketSignal || 'Low Data'}
          type="meta"
        />
      </div>

      {/* Reason */}
      <div className={styles.reason}>
        <p className={styles.reasonText}>{result.reason}</p>
      </div>

      {/* Score Breakdown */}
      {showBreakdown && (
        <ScoreBreakdown breakdown={result.scoreBreakdown} />
      )}
    </div>
  );
};

/**
 * Score breakdown display
 */
interface ScoreBreakdownProps {
  breakdown: DimensionScore[];
}

const ScoreBreakdown: React.FC<ScoreBreakdownProps> = ({ breakdown }) => {
  // Sort by score (highest first)
  const sorted = [...breakdown].sort((a, b) => b.score - a.score);

  return (
    <div className={styles.breakdown}>
      <h4 className={styles.breakdownTitle}>Score Breakdown</h4>
      <div className={styles.dimensionsList}>
        {sorted.map((dim) => (
          <DimensionItem key={dim.name} dimension={dim} />
        ))}
      </div>
    </div>
  );
};

/**
 * Dimension score item
 */
interface DimensionItemProps {
  dimension: DimensionScore;
}

const DimensionItem: React.FC<DimensionItemProps> = ({ dimension }) => {
  const percentage = (dimension.score / dimension.maxPoints) * 100;

  return (
    <div className={styles.dimensionItem}>
      <div className={styles.dimensionHeader}>
        <span className={styles.dimensionName}>{dimension.name}</span>
        <span className={styles.dimensionScore}>
          {dimension.score}/{dimension.maxPoints}
        </span>
      </div>
      <div className={styles.progressBar}>
        <div
          className={`${styles.progressFill} ${
            percentage >= 75
              ? styles.excellent
              : percentage >= 50
              ? styles.good
              : percentage >= 25
              ? styles.fair
              : styles.poor
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <p className={styles.dimensionRationale}>{dimension.rationale}</p>
    </div>
  );
};

/**
 * Summary item
 */
interface SummaryItemProps {
  label: string;
  value: string;
  type: 'match' | 'fitTag' | 'recommendation' | 'meta';
}

const SummaryItem: React.FC<SummaryItemProps> = ({ label, value, type }) => {
  const getBadgeClass = () => {
    switch (type) {
      case 'match':
        return value === 'strong'
          ? styles.badgeStrong
          : value === 'partial'
          ? styles.badgePartial
          : styles.badgeWeak;
      case 'fitTag':
        return styles[`badgeFit${value}`] || styles.badgeFit;
      case 'recommendation':
        return value === 'add_to_shared'
          ? styles.badgeAdd
          : value === 'add_to_product'
          ? styles.badgeAdd
          : value === 'watch_only'
          ? styles.badgeWatch
          : styles.badgeReject;
      case 'meta':
        return styles.badgeFit;
      default:
        return '';
    }
  };

  return (
    <div className={styles.summaryItem}>
      <p className={styles.summaryLabel}>{label}</p>
      <div className={`${styles.badge} ${getBadgeClass()}`}>
        {value.replace(/_/g, ' ')}
      </div>
    </div>
  );
};

/**
 * Score gauge visualization
 */
interface ScoreGaugeProps {
  score: number;
}

const ScoreGauge: React.FC<ScoreGaugeProps> = ({ score }) => {
  const getGaugeColor = () => {
    if (score >= 80) return '#48bb78';
    if (score >= 60) return '#38a169';
    if (score >= 40) return '#ed8936';
    if (score >= 20) return '#f56565';
    return '#c53030';
  };

  return (
    <div className={styles.gauge}>
      <svg
        viewBox="0 0 100 100"
        className={styles.gaugeSvg}
      >
        {/* Background arc */}
        <circle
          cx="50"
          cy="70"
          r="40"
          fill="none"
          stroke="#f0f0f0"
          strokeWidth="8"
        />
        {/* Score arc */}
        <circle
          cx="50"
          cy="70"
          r="40"
          fill="none"
          stroke={getGaugeColor()}
          strokeWidth="8"
          strokeDasharray={`${(score / 100) * 251.2} 251.2`}
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};

export default KeywordAnalysisResultComponent;
