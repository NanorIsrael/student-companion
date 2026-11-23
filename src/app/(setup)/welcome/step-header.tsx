const STEPS = ["Term dates", "Classes", "Next deadline"];

/** "Step 2 of 3" with a progress bar and the step's title. */
export function StepHeader({
  step,
  title,
  description,
}: {
  step: 1 | 2 | 3;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6">
      <p className="text-sm font-medium text-primary">
        Step {step} of {STEPS.length} · {STEPS[step - 1]}
      </p>
      <div
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={step}
        aria-valuetext={`Step ${step} of ${STEPS.length}`}
        className="mt-2 flex gap-1"
      >
        {STEPS.map((name, index) => (
          <span
            key={name}
            className={`h-1.5 flex-1 rounded-full ${index < step ? "bg-primary" : "bg-line"}`}
          />
        ))}
      </div>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </div>
  );
}
