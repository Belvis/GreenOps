package com.greenops.monitoring;

import com.greenops.webaudit.dto.WebAuditResult;
import com.greenops.webaudit.service.JsoupAnalysisService;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("!monitoring-stub")
public class WebMetricProvider implements MetricProvider {

    private final JsoupAnalysisService analysisService;

    public WebMetricProvider(JsoupAnalysisService analysisService) {
        this.analysisService = analysisService;
    }

    @Override
    public TargetType supports() {
        return TargetType.WEB;
    }

    @Override
    public double fetchCurrentScore(String targetId) {
        WebAuditResult result = analysisService.analyze(targetId);

        if (result.ecoIndex() == null) {
            throw new IllegalStateException(
                "Score EcoIndex indisponible pour " + targetId
            );
        }

        return result.ecoIndex().score();
    }

    @Override
    public boolean higherIsBetter() {
        return true;
    }
}
