import { taskCardIconHtml } from "@/constants/icons";
import type { TaskCard } from "@/types";

interface TaskCardItemProps {
  card: TaskCard;
  onScan: (taskId: string) => void;
}

export function TaskCardItem({ card, onScan }: TaskCardItemProps) {
  return (
    <article className="task-card">
      {card.hot ? <span className="task-card-badge">HOT</span> : null}
      <div className="task-card-head">{card.title}</div>
      <div className="task-card-icon" dangerouslySetInnerHTML={{ __html: taskCardIconHtml(card.icon) }} />
      <div className="task-card-foot">
        {card.enabled ? (
          <button type="button" className="btn-scan" onClick={() => onScan(card.id)}>
            立即扫描
          </button>
        ) : (
          <span className="btn-scan disabled">未购买</span>
        )}
      </div>
    </article>
  );
}
