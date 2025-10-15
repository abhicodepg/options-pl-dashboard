import React from 'react'; export const Table=({children,className=''})=> <table className={'table '+className}>{children}</table>;
export const THead=({children})=> <thead className='text-slate-500'>{children}</thead>;
export const TBody=({children})=> <tbody>{children}</tbody>;
export const TR=({children,className=''})=> <tr className={'border-t border-slate-200 dark:border-slate-700 '+className}>{children}</tr>;
export const TH=({children})=> <th className='th'>{children}</th>;
export const TD=({children,className='',...rest})=> <td className={'td '+className}{...rest}>{children}</td>;
