"use client";

import { Check, Languages, Loader2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { scoreColor } from "@/components/call-status-badge";
import { DiffText } from "@/components/diff-text";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TranslationEs } from "@/lib/ai/translator";
import {
  PROTOCOL_STEP_LABELS,
  PROTOCOL_STEPS,
  SCORE_CATEGORIES,
  SCORE_CATEGORY_LABELS,
  SCORE_WEIGHTS,
} from "@/lib/game/constants";
import { translateAction } from "../../actions";

export type FeedbackData = {
  scores: Record<string, number>;
  corrections: { original: string; corrected: string; category: string; explanation: string }[];
  betterPhrases: { original: string; suggestion: string; why: string }[];
  protocolChecklist: Record<string, boolean>;
  strengths: string[];
  improvements: string[];
  summaryEn: string;
};

export function FeedbackView({
  callId,
  data,
  initialTranslation,
  canTranslate,
}: {
  callId: string;
  data: FeedbackData;
  initialTranslation: TranslationEs | null;
  canTranslate: boolean;
}) {
  const [translation, setTranslation] = useState(initialTranslation);
  const [lang, setLang] = useState<"en" | "es">("en");
  const [pending, startTransition] = useTransition();
  const es = lang === "es" && translation ? translation : null;

  function translate() {
    startTransition(async () => {
      const result = await translateAction(callId);
      if (result.ok && result.data) {
        setTranslation(result.data);
        setLang("es");
      } else if (!result.ok) {
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {lang === "es" && translation ? "Tu retroalimentación" : "Your feedback"}
        </h2>
        {translation ? (
          <Tabs value={lang} onValueChange={(v) => setLang(v as "en" | "es")}>
            <TabsList>
              <TabsTrigger value="en">English</TabsTrigger>
              <TabsTrigger value="es">Español</TabsTrigger>
            </TabsList>
          </Tabs>
        ) : (
          canTranslate && (
            <Button variant="outline" onClick={translate} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <Languages />}
              Traducir al español
            </Button>
          )
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{es ? "Resumen" : "Summary"}</CardTitle>
        </CardHeader>
        <CardContent>
          <p data-testid="summary">{es ? es.summary : data.summaryEn}</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{es ? "Puntaje por categoría" : "Scores by category"}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            {SCORE_CATEGORIES.map((category) => {
              const score = data.scores[category] ?? 0;
              return (
                <div key={category} className="grid gap-1" data-testid={`score-${category}`}>
                  <div className="flex justify-between text-sm">
                    <span>
                      {SCORE_CATEGORY_LABELS[category]}{" "}
                      <span className="text-xs text-muted-foreground">
                        ({Math.round(SCORE_WEIGHTS[category] * 100)}%)
                      </span>
                    </span>
                    <span className={`font-semibold ${scoreColor(score)}`}>{score}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${score}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{es ? "Protocolo de la llamada" : "Call protocol"}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2">
              {PROTOCOL_STEPS.map((step) => {
                const done = !!data.protocolChecklist[step];
                return (
                  <li
                    key={step}
                    className="flex items-start gap-2 text-sm"
                    data-testid={`protocol-${step}`}
                    data-done={done}
                  >
                    {done ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                    ) : (
                      <X className="mt-0.5 size-4 shrink-0 text-red-600" />
                    )}
                    {PROTOCOL_STEP_LABELS[step]}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{es ? "Correcciones" : "Corrections"}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.corrections.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {es ? "No se encontraron errores. ¡Excelente!" : "No mistakes found. Great job!"}
            </p>
          ) : (
            <ul className="grid gap-4" data-testid="corrections">
              {data.corrections.map((c, i) => (
                <li key={i} className="grid gap-1.5 rounded-lg border p-3">
                  <DiffText original={c.original} corrected={c.corrected} />
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium capitalize">{c.category}:</span>{" "}
                    {es ? (es.corrections[i] ?? c.explanation) : c.explanation}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {data.betterPhrases.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{es ? "Frases más profesionales" : "More professional phrases"}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3">
              {data.betterPhrases.map((p, i) => (
                <li key={i} className="grid gap-0.5 text-sm">
                  <p>
                    <span className="text-muted-foreground line-through">{p.original}</span> →{" "}
                    <span className="font-medium">“{p.suggestion}”</span>
                  </p>
                  <p className="text-muted-foreground">{es ? (es.betterPhrases[i] ?? p.why) : p.why}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{es ? "Fortalezas" : "Strengths"}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {(es ? es.strengths : data.strengths).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{es ? "Puntos de mejora" : "To improve"}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-5 text-sm" data-testid="improvements">
              {(es ? es.improvements : data.improvements).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
