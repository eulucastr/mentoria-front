import { Link } from 'react-router-dom';
import { Plus, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { ActivePlanCard } from '@/components/molecules/active-plan-card';
import { CycleShares } from '@/components/molecules/cycle-preview';
import {
  confirmDeletePlan,
  describePlan,
  getActivePlan,
  getPlans,
  planSummary,
  setActivePlan,
  useStudyPlans,
} from '@/lib/study-plans';
import { useStudyData } from '@/lib/study-store';
import type { StudyData } from '@/types/study-data';
import type { StudyPlan, StudyPlansData } from '@/types/study-plan';

export function PlanningPage() {
  const study = useStudyData();
  const plansData = useStudyPlans();
  const plans = getPlans(plansData, study);
  const active = getActivePlan(plansData, study);
  const others = plans.filter((p) => p.id !== active?.id);

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-medium">Planejamento</h2>
        {plans.length > 0 && (
          <Button render={<Link to="/planejamento/novo" />}>
            <Plus /> Novo plano
          </Button>
        )}
      </div>

      {plans.length === 0 ? (
        <Card className="items-center py-12 text-center">
          <CardHeader className="w-full max-w-md items-center">
            <CardTitle>Monte seu ciclo de estudos</CardTitle>
            <CardDescription>
              Escolha um concurso, diga quanto tempo você tem por semana e a importância de cada disciplina. O plano
              distribui as sessões e alterna as disciplinas para você.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button render={<Link to="/planejamento/novo" />}>
              <Plus /> Criar primeiro plano
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {active ? (
            <ActivePlanCard plan={active} plans={plansData} study={study} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Nenhum plano ativo. Escolha abaixo o plano que você quer seguir.
            </p>
          )}

          {others.length > 0 && (
            <section className="flex flex-col gap-3">
              <h3 className="text-sm font-medium text-muted-foreground">{active ? 'Outros planos' : 'Seus planos'}</h3>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {others.map((plan) => (
                  <PlanCard key={plan.id} plan={plan} plans={plansData} study={study} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function PlanCard({ plan, plans, study }: { plan: StudyPlan; plans: StudyPlansData; study: StudyData }) {
  const { slots, names, colors, shares, totalMinutes, exam } = describePlan(plans, study, plan);

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{plan.name}</CardTitle>
        <CardDescription>
          {plan.kind === 'weekly' ? 'Semanal' : 'Ciclo'} · {exam?.name} ·{' '}
          {planSummary(plan, slots.length, totalMinutes)}
        </CardDescription>
        <CardAction>
          <Button variant="ghost" size="icon-sm" title="Excluir plano" onClick={() => confirmDeletePlan(plan)}>
            <Trash2 />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <CycleShares cycle={shares} names={names} colors={colors} />
        <Button variant="outline" onClick={() => setActivePlan(plan.id)}>
          <Star /> Ativar plano
        </Button>
      </CardContent>
    </Card>
  );
}
