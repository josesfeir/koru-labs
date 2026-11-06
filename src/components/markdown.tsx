import ReactMarkdown from "react-markdown";

/** react-markdown no interpreta HTML crudo y sanea los enlaces: es seguro con texto de usuarios. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose">
      <ReactMarkdown
        components={{
          a: (props) => <a {...props} target="_blank" rel="noopener noreferrer nofollow" />,
          img: ({ alt }) => <span>{alt}</span>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
