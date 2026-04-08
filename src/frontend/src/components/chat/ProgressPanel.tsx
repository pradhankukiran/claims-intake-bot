import type { FnolProgress } from '../../types/chat';

export function ProgressPanel({ progress }: { progress: FnolProgress }) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-6">
        FNOL Progress
      </h2>
      <div className="relative">
        {progress.steps.map((step, i) => {
          const isLast = i === progress.steps.length - 1;
          return (
            <div key={step.key} className="flex gap-3 pb-6 last:pb-0">
              {/* Connector line + dot */}
              <div className="flex flex-col items-center">
                {step.status === 'complete' ? (
                  <div className="w-6 h-6 bg-gray-900 flex items-center justify-center flex-shrink-0">
                    <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                ) : step.status === 'active' ? (
                  <div className="w-6 h-6 border-2 border-gray-900 bg-white flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 bg-gray-900" />
                  </div>
                ) : (
                  <div className="w-6 h-6 border-2 border-gray-300 bg-white flex-shrink-0" />
                )}
                {!isLast && (
                  <div className={`w-0.5 flex-1 mt-1 ${
                    step.status === 'complete' ? 'bg-gray-900' : 'bg-gray-200'
                  }`} />
                )}
              </div>

              {/* Step content */}
              <div className="pt-0.5 min-w-0 flex-1">
                <div className={`text-sm font-medium ${
                  step.status === 'complete' ? 'text-gray-900' :
                  step.status === 'active' ? 'text-gray-900' :
                  'text-gray-400'
                }`}>
                  {step.label}
                </div>
                {step.status === 'complete' && step.value && (
                  <div className="text-xs text-gray-500 mt-0.5 truncate">
                    {step.value}
                  </div>
                )}
                {step.status === 'active' && (
                  <div className="text-xs text-gray-500 mt-0.5">
                    Waiting for input...
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
