import { TextInput, type TextInputProps } from './text-input'

/*
  Campo numérico em texto (inputMode numérico): preserva o que foi digitado,
  inclusive valores inválidos, para a API validar. type="number" descartaria
  o texto não numérico.
*/
export function NumberInput(props: Omit<TextInputProps, 'type' | 'inputMode'>) {
  return <TextInput {...props} type="text" inputMode="numeric" />
}
