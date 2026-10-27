export function SaveHeart(props: { saved: boolean; onToggle: () => void }) {
  return (
    <span
      role="checkbox"
      tabIndex={0}
      aria-checked={props.saved}
      aria-label={props.saved ? "Remove from saved recipes" : "Save this recipe"}
      title={props.saved ? "Remove from saved recipes" : "Save this recipe"}
      className={props.saved ? "save-heart saved" : "save-heart"}
      onClick={(event) => {
        event.stopPropagation();
        props.onToggle();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.stopPropagation();
          event.preventDefault();
          props.onToggle();
        }
      }}
    >
      <span aria-hidden="true">{props.saved ? "❤️" : "🤍"}</span>
    </span>
  );
}