
export function SaveHeart(props: { saved: boolean; onToggle: () => void }) {
  return (
    <button
      type="button" // Prevents the heart from accidentally submitting a form.
      aria-label={
        props.saved
          ? "Remove from saved recipes"
          : "Save this recipe"
      }
      aria-pressed={props.saved} // Indicates whether the recipe is currently saved. - Sathya-om
      title={
        props.saved
          ? "Remove from saved recipes"
          : "Save this recipe"
      }
      className={props.saved ? "save-heart saved" : "save-heart"}
      onClick={(event) => {
        // Prevents the recipe card or link from opening when the heart is clicked. - Sathya-om
        event.preventDefault();

        // Stops the click from bubbling up to the parent recipe card. - Sathya-om
        event.stopPropagation();

        // Calls the function that saves or removes the recipe from favorites. - Sathya-om
        props.onToggle();
      }}
    >
      <span aria-hidden="true">
        {props.saved ? "❤️" : "🤍"}
      </span>
    </button>
  );
}