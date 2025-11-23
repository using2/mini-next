export async function getData() {
    return { title: "Home (server)" };
  }
  
  export default function Page({ data }) {
    return (
      <div>
        <h1>{data.title}</h1>
        <p>This is home page</p>
        <a href="/blog/14">blog</a>
        &nbsp;
        <a href="/counter">counter</a>
      </div>
    );
  }
  