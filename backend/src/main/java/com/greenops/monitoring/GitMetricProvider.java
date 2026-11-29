package com.greenops.monitoring;

import com.greenops.gitanalyzer.service.GitAnalyzerService;
import com.greenops.gitanalyzer.dto.GitAnalysisResultDto;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("!monitoring-stub")
public class GitMetricProvider implements MetricProvider {

    private final GitAnalyzerService gitAnalyzerService;

    public GitMetricProvider(GitAnalyzerService gitAnalyzerService) {
        this.gitAnalyzerService = gitAnalyzerService;
    }

    @Override
    public TargetType supports() {
        return TargetType.GIT;
    }

    @Override
    public double fetchCurrentScore(String targetId) {
        GitAnalysisResultDto result =
                gitAnalyzerService.analyzePublicRepository(targetId);

        return result.totalCo2Grams();
    }

    @Override
    public boolean higherIsBetter() {
        return false;
    }
}
