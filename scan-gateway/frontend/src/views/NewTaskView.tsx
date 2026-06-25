import { TASK_CARDS } from "@/constants/tasks";
import { TaskCardItem } from "@/components/common/TaskCardItem";

interface NewTaskViewProps {
  onScan: (taskId: string) => void;
}

export function NewTaskView({ onScan }: NewTaskViewProps) {
  return (
    <>
      <section id="view-new-task" className="view active">
        <div className="section-block">
          <h2 className="section-title">任务类型</h2>
          <div className="task-card-grid">
            {TASK_CARDS.types.map((card) => (
              <TaskCardItem key={card.id} card={card} onScan={onScan} />
            ))}
          </div>
        </div>
        <div className="section-block">
          <h2 className="section-title">快速入口</h2>
          <div className="task-card-grid">
            {TASK_CARDS.quick.map((card) => (
              <TaskCardItem key={card.id} card={card} onScan={onScan} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
