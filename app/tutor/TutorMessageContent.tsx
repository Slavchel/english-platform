import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const components: Components = {
  p: ({ children }) => <p className="tutor-md__p">{children}</p>,
  h1: ({ children }) => <h3 className="tutor-md__heading">{children}</h3>,
  h2: ({ children }) => <h3 className="tutor-md__heading">{children}</h3>,
  h3: ({ children }) => <h3 className="tutor-md__heading">{children}</h3>,
  h4: ({ children }) => <h4 className="tutor-md__subheading">{children}</h4>,
  h5: ({ children }) => <h4 className="tutor-md__subheading">{children}</h4>,
  h6: ({ children }) => <h4 className="tutor-md__subheading">{children}</h4>,
  strong: ({ children }) => <strong className="tutor-md__strong">{children}</strong>,
  em: ({ children }) => <em className="tutor-md__em">{children}</em>,
  ul: ({ children }) => <ul className="tutor-md__list">{children}</ul>,
  ol: ({ children }) => (
    <ol className="tutor-md__list tutor-md__list--ordered">{children}</ol>
  ),
  li: ({ children }) => <li className="tutor-md__item">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="tutor-md__quote">{children}</blockquote>
  ),
  code: ({ children }) => <code className="tutor-md__code">{children}</code>,
  pre: ({ children }) => <pre className="tutor-md__pre">{children}</pre>,
  a: ({ href, children }) => (
    <a
      href={href}
      className="tutor-md__link"
      target={href?.startsWith("http") ? "_blank" : undefined}
      rel={href?.startsWith("http") ? "noreferrer" : undefined}
    >
      {children}
    </a>
  ),
  hr: () => <hr className="tutor-md__hr" />,
};

export default function TutorMessageContent({ content }: { content: string }) {
  return (
    <div className="tutor-md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
