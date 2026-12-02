/**
 * Builds the WSDL 1.1 document (document/literal wrapped, SOAP 1.1 binding)
 * from the contract in contract.js.
 */
import {
  NAMESPACE,
  NS_PREFIX,
  SERVICE_NAME,
  PORT_NAME,
  PORT_TYPE_NAME,
  BINDING_NAME,
  simpleTypes,
  complexTypes,
  listTypes,
  operations,
  fieldsOf,
  outputDefinition,
  soapActionFor,
} from './contract.js';

/** Replaced with the real public URL when the server starts. */
export const ENDPOINT_PLACEHOLDER = 'http://localhost:5050/soap/medicalAppointmentService';

const XSD_PRIMITIVES = {
  string: 'xs:string',
  int: 'xs:int',
  decimal: 'xs:decimal',
  boolean: 'xs:boolean',
  dateTime: 'xs:dateTime',
};

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const xsdType = (field) =>
  field.kind === 'primitive' ? XSD_PRIMITIVES[field.type] : `${NS_PREFIX}:${field.type}`;

function elementLine(field, indent) {
  const minOccurs = field.optional ? ' minOccurs="0"' : '';
  return `${indent}<xs:element name="${field.name}" type="${xsdType(field)}"${minOccurs}/>`;
}

function sequence(definition, indent) {
  const fields = fieldsOf(definition);
  if (fields.length === 0) return `${indent}<xs:sequence/>`;
  return [
    `${indent}<xs:sequence>`,
    ...fields.map((field) => elementLine(field, `${indent}  `)),
    `${indent}</xs:sequence>`,
  ].join('\n');
}

function buildSimpleTypes() {
  return Object.entries(simpleTypes)
    .map(([name, def]) => {
      const facets = def.enum
        ? def.enum.map((value) => `          <xs:enumeration value="${escapeXml(value)}"/>`).join('\n')
        : `          <xs:pattern value="${escapeXml(def.pattern)}"/>`;
      return [
        `      <xs:simpleType name="${name}">`,
        `        <xs:annotation><xs:documentation>${escapeXml(def.doc)}</xs:documentation></xs:annotation>`,
        '        <xs:restriction base="xs:string">',
        facets,
        '        </xs:restriction>',
        '      </xs:simpleType>',
      ].join('\n');
    })
    .join('\n');
}

function buildComplexTypes() {
  return Object.entries(complexTypes)
    .map(([name, def]) =>
      [`      <xs:complexType name="${name}">`, sequence(def, '        '), '      </xs:complexType>'].join('\n'),
    )
    .join('\n');
}

function buildListTypes() {
  return Object.entries(listTypes)
    .map(([name, def]) => {
      const itemType = complexTypes[def.type] || simpleTypes[def.type] ? `${NS_PREFIX}:${def.type}` : XSD_PRIMITIVES[def.type];
      return [
        `      <xs:complexType name="${name}">`,
        '        <xs:sequence>',
        `          <xs:element name="${def.item}" type="${itemType}" minOccurs="0" maxOccurs="unbounded"/>`,
        '        </xs:sequence>',
        '      </xs:complexType>',
      ].join('\n');
    })
    .join('\n');
}

function buildOperationElements() {
  return Object.entries(operations)
    .map(([name, op]) =>
      [
        `      <!-- ${op.service}.${name} -->`,
        `      <xs:element name="${name}Request">`,
        '        <xs:complexType>',
        sequence(op.input, '          '),
        '        </xs:complexType>',
        '      </xs:element>',
        `      <xs:element name="${name}Response">`,
        '        <xs:complexType>',
        sequence(outputDefinition(name), '          '),
        '        </xs:complexType>',
        '      </xs:element>',
      ].join('\n'),
    )
    .join('\n');
}

function buildMessages() {
  const messages = Object.keys(operations).map((name) =>
    [
      `  <wsdl:message name="${name}Input">`,
      `    <wsdl:part name="parameters" element="${NS_PREFIX}:${name}Request"/>`,
      '  </wsdl:message>',
      `  <wsdl:message name="${name}Output">`,
      `    <wsdl:part name="parameters" element="${NS_PREFIX}:${name}Response"/>`,
      '  </wsdl:message>',
    ].join('\n'),
  );
  messages.push(
    [
      '  <wsdl:message name="ServiceFaultMessage">',
      `    <wsdl:part name="fault" element="${NS_PREFIX}:ServiceFault"/>`,
      '  </wsdl:message>',
    ].join('\n'),
  );
  return messages.join('\n');
}

function describeAccess(access) {
  if (access === 'public') return 'Access: public (no token required).';
  if (access === 'authenticated') return 'Access: any signed-in user.';
  if (access === 'registration') return 'Access: a signed-in Firebase user without a profile yet.';
  return `Access: ${access.join(', ')}.`;
}

function buildPortType() {
  const ops = Object.entries(operations).map(([name, op]) =>
    [
      `    <wsdl:operation name="${name}">`,
      `      <wsdl:documentation>[${op.service}] ${escapeXml(op.doc)} ${describeAccess(op.access)}</wsdl:documentation>`,
      `      <wsdl:input message="${NS_PREFIX}:${name}Input"/>`,
      `      <wsdl:output message="${NS_PREFIX}:${name}Output"/>`,
      `      <wsdl:fault name="ServiceFault" message="${NS_PREFIX}:ServiceFaultMessage"/>`,
      '    </wsdl:operation>',
    ].join('\n'),
  );
  return [`  <wsdl:portType name="${PORT_TYPE_NAME}">`, ...ops, '  </wsdl:portType>'].join('\n');
}

function buildBinding() {
  const ops = Object.keys(operations).map((name) =>
    [
      `    <wsdl:operation name="${name}">`,
      `      <soap:operation soapAction="${soapActionFor(name)}" style="document"/>`,
      '      <wsdl:input><soap:body use="literal"/></wsdl:input>',
      '      <wsdl:output><soap:body use="literal"/></wsdl:output>',
      '      <wsdl:fault name="ServiceFault"><soap:fault name="ServiceFault" use="literal"/></wsdl:fault>',
      '    </wsdl:operation>',
    ].join('\n'),
  );
  return [
    `  <wsdl:binding name="${BINDING_NAME}" type="${NS_PREFIX}:${PORT_TYPE_NAME}">`,
    '    <soap:binding style="document" transport="http://schemas.xmlsoap.org/soap/http"/>',
    ...ops,
    '  </wsdl:binding>',
  ].join('\n');
}

export function buildWsdl({ endpoint = ENDPOINT_PLACEHOLDER } = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!--
  Medical Appointment Booking and Hospital Management System
  WSDL 1.1 contract - document/literal wrapped style, SOAP 1.1 over HTTP.

  GENERATED FILE - do not edit by hand.
  Source: backend/src/soap/definitions/contract.js
  Regenerate with: npm run wsdl
-->
<wsdl:definitions name="${SERVICE_NAME}"
  targetNamespace="${NAMESPACE}"
  xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"
  xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/"
  xmlns:xs="http://www.w3.org/2001/XMLSchema"
  xmlns:${NS_PREFIX}="${NAMESPACE}">

  <wsdl:documentation>
    SOAP web service of the Medical Appointment Booking and Hospital Management System.
    Protected operations require a Firebase ID token in the HTTP header "Authorization: Bearer &lt;token&gt;".
    Errors are returned as SOAP 1.1 Faults whose detail element contains a ${NS_PREFIX}:ServiceFault.
  </wsdl:documentation>

  <wsdl:types>
    <xs:schema targetNamespace="${NAMESPACE}" elementFormDefault="qualified">

      <!-- ===================== Simple types ===================== -->
${buildSimpleTypes()}

      <!-- ===================== Complex types ==================== -->
${buildComplexTypes()}

      <!-- ====================== List types ====================== -->
${buildListTypes()}

      <!-- ===================== Fault detail ===================== -->
      <xs:element name="ServiceFault" type="${NS_PREFIX}:ServiceFault"/>

      <!-- ============ Request and response elements ============= -->
${buildOperationElements()}

    </xs:schema>
  </wsdl:types>

  <!-- ========================= Messages ========================= -->
${buildMessages()}

  <!-- ========================= Port type ======================== -->
${buildPortType()}

  <!-- ========================== Binding ========================= -->
${buildBinding()}

  <!-- ========================== Service ========================= -->
  <wsdl:service name="${SERVICE_NAME}">
    <wsdl:documentation>Medical appointment booking, scheduling and hospital administration.</wsdl:documentation>
    <wsdl:port name="${PORT_NAME}" binding="${NS_PREFIX}:${BINDING_NAME}">
      <soap:address location="${escapeXml(endpoint)}"/>
    </wsdl:port>
  </wsdl:service>

</wsdl:definitions>
`;
}
